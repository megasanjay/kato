// Writes affirmations with an OpenRouter model, for both the scheduled script and
// the admin page.
//
// No Nitro auto-imports in here: scripts/ imports this file directly.
import { z } from "zod";

import { AFFIRMATION_MAX_LENGTH } from "../../shared/utils/affirmation";

const TIMEOUT_MS = 30_000;

const responseSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

const buildPrompt = (count: number, previous: string[]) =>
  `Write ${count} daily affirmation(s) for a calm new tab page. Each is shown on its own, in small text under the clock and date, for a whole day.

- One sentence of plain, warm English, at most ${AFFIRMATION_MAX_LENGTH - 10} characters.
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
        model:
          process.env.OPENROUTER_AFFIRMATION_MODEL ||
          "anthropic/claude-haiku-5.5",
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
        .array(z.string().trim().min(1).max(AFFIRMATION_MAX_LENGTH))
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

/** Writes `count` new affirmations that don't repeat any in `previous`. */
export const writeAffirmations = async (
  count: number,
  previous: string[],
  attempts = 3,
) => {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  for (let attempt = 1; ; attempt++) {
    try {
      return await requestAffirmations(count, previous, apiKey);
    } catch (error) {
      // Fail rather than return a stand-in; the home page simply hides the
      // affirmation when a day has none.
      if (attempt >= attempts) throw error;

      console.error(`Attempt ${attempt}/${attempts} failed, retrying`, error);
    }
  }
};
