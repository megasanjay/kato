import { z } from "zod";

// Turns free text like "dentist tomorrow 9am" into countdown fields with a
// small OpenRouter model. The client converts the result to a local date and
// falls back to chrono-node when this endpoint fails.

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const resultSchema = z.object({
  title: z.string().trim(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable(),
  timeZone: z.string().nullable(),
});

const RESPONSE_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "countdown",
    strict: true,
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        date: { type: ["string", "null"] },
        time: { type: ["string", "null"] },
        timeZone: { type: ["string", "null"] },
      },
      required: ["title", "date", "time", "timeZone"],
      additionalProperties: false,
    },
  },
};

// "Wednesday 2026-12-02, 14:00" as seen in the user's time zone.
// "2026-12-02" in the user's time zone (en-CA formats dates as YYYY-MM-DD).
const todayIn = (timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

const describeNow = (timeZone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );

  return `${parts.weekday} ${parts.year}-${parts.month}-${parts.day}, ${parts.hour}:${parts.minute}`;
};

export default defineEventHandler(async (event) => {
  const {
    openrouter,
    public: { limits, siteUrl },
  } = useRuntimeConfig(event);
  const schema = z.object({
    text: z
      .string()
      .trim()
      .min(1)
      .max(limits.text.titleMaxLength * 2),
    timeZone: z.string().refine(isTimeZone).catch("UTC"),
  });

  const { user } = await requireUserSession(event);
  const body = await readValidatedBody(event, schema.parse);

  const { perMinute, perDay } = openrouter.countdownRateLimit;
  enforceRateLimit(`countdown-parse:minute:${user.id}`, perMinute, 60_000);
  enforceRateLimit(`countdown-parse:day:${user.id}`, perDay, 86_400_000);

  if (!openrouter.apiKey) {
    throw createError({
      statusCode: 503,
      statusMessage: "Countdown parsing is not configured",
    });
  }

  const system = [
    "Extract a countdown from the user's text.",
    `Now is ${describeNow(body.timeZone)} in the user's time zone (${body.timeZone}).`,
    'Return JSON: {"title": the event name, "date": "YYYY-MM-DD" or null if there is no date, "time": "HH:mm" (24h) or null if no time is given, "timeZone": IANA zone only if the text names one (PDT -> America/Los_Angeles), else null}.',
    'Relative dates ("next friday", "in 3 weeks") count from now. A date without a year is its next future occurrence.',
    "Title: a short, clean label for the event. Fix spelling, grammar and punctuation (moms bday -> Mom's birthday). Use sentence case: capitalize the first word and proper nouns only. Leave out the date and time words, but keep places and people (sarahs weding in paris june 14 -> Sarah's wedding in Paris). Keep the user's meaning and wording; don't add details or emoji.",
  ].join("\n");

  let content: string | undefined;

  try {
    const response = await $fetch<{
      choices?: { message?: { content?: string | null } }[];
    }>("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openrouter.apiKey}`,
        // App attribution: shows these calls as Kato in OpenRouter analytics.
        "HTTP-Referer": siteUrl,
        "X-OpenRouter-Title": "Kato",
      },
      body: {
        models: openrouter.countdownModels,
        messages: [
          { role: "system", content: system },
          { role: "user", content: body.text },
        ],
        response_format: RESPONSE_FORMAT,
        temperature: 0,
        max_tokens: 200,
      },
      timeout: 10_000,
    });

    content = response.choices?.[0]?.message?.content ?? undefined;
  } catch (error) {
    console.error("OpenRouter countdown parse failed:", error);
  }

  const parsed = content
    ? resultSchema.safeParse(
        (() => {
          try {
            return JSON.parse(content);
          } catch {
            return null;
          }
        })(),
      )
    : null;

  if (!parsed?.success) {
    throw createError({
      statusCode: 502,
      statusMessage: "Could not parse countdown",
    });
  }

  const result = parsed.data;

  // No date means the text wasn't a countdown (or was an attempt to use the
  // model for something else): return nothing the caller could use.
  if (!result.date) {
    throw createError({
      statusCode: 422,
      statusMessage: "No date found",
    });
  }

  // Small models often keep the current year for "june 14" even when that
  // date has passed. Without a year in the text, roll it forward. ISO dates
  // compare correctly as strings.
  let date = result.date;
  const today = todayIn(body.timeZone);

  if (!/\b\d{4}\b/.test(body.text)) {
    for (let i = 0; i < 2 && date < today; i++) {
      date = `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;
    }
  }

  return {
    title: result.title.slice(0, limits.text.titleMaxLength),
    date,
    time: result.time,
    timeZone:
      result.timeZone && isTimeZone(result.timeZone) ? result.timeZone : null,
  };
});
