// Only returns text. Nothing is saved until the admin accepts it.
import { z } from "zod";

const schema = z.object({
  // Suggestions already turned down, so asking again gives something new.
  avoid: z.array(z.string().max(AFFIRMATION_MAX_LENGTH)).max(50).default([]),
});

export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const { avoid } = await readValidatedBody(event, schema.parse);

  if (!process.env.OPENROUTER_API_KEY) {
    throw createError({
      statusCode: 500,
      message: "OPENROUTER_API_KEY is not configured",
    });
  }

  const existing = await prisma.affirmation.findMany({
    select: { affirmation: true },
  });

  try {
    // Fewer attempts than the script, since someone is waiting for this one.
    const [affirmation] = await writeAffirmations(
      1,
      [...existing.map((entry) => entry.affirmation), ...avoid],
      2,
    );

    return { affirmation: affirmation! };
  } catch (error) {
    console.error("Failed to suggest an affirmation", error);

    throw createError({
      statusCode: 502,
      message: "The model didn't return a usable affirmation. Try again.",
    });
  }
});
