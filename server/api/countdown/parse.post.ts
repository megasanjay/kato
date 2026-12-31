import { z } from "zod";

// Turns free text like "dentist tomorrow 9am", or a pasted itinerary, into one
// or more countdowns with a small OpenRouter model. The client converts the
// results to local dates and falls back to chrono-node when this endpoint fails.

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

// Date.parse alone isn't enough: it turns "2027-02-29" into March 1.
const isRealDate = (date: string) => {
  const parsed = new Date(`${date}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

const eventSchema = z.object({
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

const resultSchema = z.object({ events: z.array(eventSchema) });

const RESPONSE_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "countdowns",
    strict: true,
    schema: {
      type: "object",
      properties: {
        events: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              date: { type: ["string", "null"] },
              time: { type: ["string", "null"] },
              // Not returned. Naming the city first keeps the model from
              // guessing the zone, e.g. Denver's for a Las Vegas departure.
              departureCity: { type: ["string", "null"] },
              timeZone: { type: ["string", "null"] },
            },
            required: ["title", "date", "time", "departureCity", "timeZone"],
            additionalProperties: false,
          },
        },
      },
      required: ["events"],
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
    text: z.string().trim().min(1).max(openrouter.countdownTextMaxLength),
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
    "Extract the events to count down to from the user's text.",
    `Now is ${describeNow(body.timeZone)} in the user's time zone (${body.timeZone}).`,
    'Return JSON: {"events": [...]}, in date order, where each event is {"title": the event name, "date": "YYYY-MM-DD" or null if there is no date, "time": "HH:mm" (24h) or null if no time is given, "departureCity": for a flight or train, the city it departs from, else null, "timeZone": IANA zone if the text names one (PDT -> America/Los_Angeles) or, for a flight or train, the zone of departureCity (Tokyo -> Asia/Tokyo), else null}. With no event in the text, return an empty list.',
    'Relative dates ("next friday", "in 3 weeks") count from now. A date without a year is its next future occurrence.',
    `Most text describes one event, so return one. Return several (up to ${openrouter.countdownMaxEvents}) only for separate events with their own dates. An event that spans several days is one event, on its start date.`,
    "The text may be a pasted confirmation, itinerary or invitation. For travel, return each flight or train at its departure time, named by destination (Flight to Tokyo); arrivals are not events, and connections on the same journey count as one event to the final destination. Leave confirmation numbers, seats and passenger names out of titles.",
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
        max_tokens: 1000,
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

  // Small models often keep the current year for "june 14" even when that
  // date has passed. Without a year in the text, roll it forward. ISO dates
  // compare correctly as strings.
  const today = todayIn(body.timeZone);
  // Only 20xx, so a flight or order number doesn't count as a year.
  const hasYear = /\b20\d{2}\b/.test(body.text);

  // Null when the date doesn't exist, e.g. February 30.
  const rollForward = (date: string) => {
    if (isRealDate(date) && (hasYear || date >= today)) return date;
    if (hasYear) return null;

    const thisYear = Number(today.slice(0, 4));

    // February 29 can be up to 8 years away (2096 to 2104).
    for (let year = thisYear; year <= thisYear + 8; year++) {
      const rolled = `${year}${date.slice(4)}`;
      if (rolled >= today && isRealDate(rolled)) return rolled;
    }

    return null;
  };

  const events = parsed.data.events
    .flatMap(({ title, date, time, timeZone }) => {
      const rolled = date && rollForward(date);
      if (!rolled) return [];

      return [
        {
          title: title.slice(0, limits.text.titleMaxLength),
          date: rolled,
          time,
          timeZone: timeZone && isTimeZone(timeZone) ? timeZone : null,
        },
      ];
    })
    .sort((left, right) =>
      `${left.date} ${left.time ?? ""}`.localeCompare(
        `${right.date} ${right.time ?? ""}`,
      ),
    )
    .slice(0, openrouter.countdownMaxEvents);

  // No dates means the text wasn't a countdown (or was an attempt to use the
  // model for something else): return nothing the caller could use.
  if (events.length === 0) {
    throw createError({
      statusCode: 422,
      statusMessage: "No date found",
    });
  }

  return { events };
});
