// Makes sure today and the next two days have an affirmation, written by an
// OpenRouter model, and deletes ones older than 60 days. Pass --dry-run to
// print new affirmations without changing the database.
import "dotenv/config";
import dayjs from "dayjs";
import { z } from "zod";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DAYS_AHEAD = 2;
const KEEP_DAYS = 60;

const MODEL =
  process.env.OPENROUTER_AFFIRMATION_MODEL || "anthropic/claude-haiku-5.5";
const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;
// The home page cuts affirmations off after three short lines.
const MAX_LENGTH = 90;

const dryRun = process.argv.includes("--dry-run");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Capture the current date once so generation stays consistent within a run.
const now = dayjs();

const responseSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

const buildPrompt = (count: number, previous: string[]) =>
  `Write ${count} daily affirmation(s) for a calm new tab page. Each is shown on its own, in small text under the clock and date, for a whole day.

- One sentence of plain, warm English, at most ${MAX_LENGTH - 10} characters.
- Speak to the reader as "you", or make a gentle observation.
- Be specific and grounded. Avoid clichés, hype, toxic positivity and advice about productivity.
- Don't mention a date, day, season, religion or the reader's circumstances.
- No quotation marks, emoji, hashtags or attributions.
- Make each one different in idea and wording from the others and from the ones already used.

Already used:
${previous.length > 0 ? previous.map((text) => `- ${text}`).join("\n") : "(none)"}`;

const requestAffirmations = async (
  count: number,
  previous: string[],
  apiKey: string,
) => {
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: buildPrompt(count, previous) }],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "affirmations",
            strict: true,
            schema: {
              type: "object",
              properties: {
                affirmations: { type: "array", items: { type: "string" } },
              },
              required: ["affirmations"],
              additionalProperties: false,
            },
          },
        },
        // Only route to providers that honour the JSON schema.
        provider: { require_parameters: true },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    throw new Error(
      `OpenRouter request failed (${response.status}): ${await response.text()}`,
    );
  }

  const { choices } = responseSchema.parse(await response.json());

  // The JSON schema can't enforce the count, length or uniqueness, so a bad
  // answer is rejected here and retried.
  const { affirmations } = z
    .object({
      affirmations: z
        .array(z.string().trim().min(1).max(MAX_LENGTH))
        .length(count),
    })
    .parse(JSON.parse(choices[0]!.message.content));

  const used = new Set(previous.map((text) => text.toLowerCase()));

  for (const text of affirmations) {
    if (used.has(text.toLowerCase())) {
      throw new Error(`The model repeated an affirmation: ${text}`);
    }

    used.add(text.toLowerCase());
  }

  return affirmations;
};

const writeAffirmations = async (count: number, previous: string[]) => {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  for (let attempt = 1; ; attempt++) {
    try {
      return await requestAffirmations(count, previous, apiKey);
    } catch (error) {
      // Fail the run rather than save a stand-in; the home page simply hides
      // the affirmation when a day has none.
      if (attempt >= ATTEMPTS) throw error;

      console.error(`Attempt ${attempt}/${ATTEMPTS} failed, retrying`, error);
    }
  }
};

const generateMissing = async () => {
  const dates = Array.from({ length: DAYS_AHEAD + 1 }, (_, offset) =>
    now.add(offset, "day").format("YYYY-MM-DD"),
  );

  const existing = await prisma.affirmation.findMany({
    select: { affirmation: true, date: true },
  });

  const missing = dates.filter(
    (date) => !existing.some((entry) => entry.date === date),
  );

  if (missing.length === 0) {
    console.log("Every upcoming day already has an affirmation");

    return;
  }

  const affirmations = await writeAffirmations(
    missing.length,
    existing.map((entry) => entry.affirmation),
  );

  const data = missing.map((date, index) => ({
    date,
    affirmation: affirmations[index]!,
  }));

  for (const { date, affirmation } of data) {
    console.log(`${date}: ${affirmation}`);
  }

  if (!dryRun) {
    await prisma.affirmation.createMany({ data });
  }
};

const deleteOld = async () => {
  const cutoff = now.subtract(KEEP_DAYS, "day").format("YYYY-MM-DD");
  const where = { date: { lt: cutoff } };

  if (dryRun) {
    const count = await prisma.affirmation.count({ where });
    console.log(`Dry run: would delete ${count} old affirmations`);

    return;
  }

  const { count } = await prisma.affirmation.deleteMany({ where });
  console.log(`Deleted ${count} old affirmations`);
};

const main = async () => {
  await generateMissing();
  await deleteOld();

  process.exit(0);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
