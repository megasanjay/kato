import { z } from "zod";

const schema = z.object({
  date: z.iso.date(),
  affirmation: z.string().trim().min(1).max(AFFIRMATION_MAX_LENGTH),
});

export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const body = await readValidatedBody(event, schema.parse);

  // The database doesn't enforce one per day, and the home page would pick
  // between duplicates arbitrarily.
  const existing = await prisma.affirmation.findFirst({
    where: { date: body.date },
    select: { id: true },
  });

  if (existing) {
    throw createError({
      statusCode: 409,
      message: "That day already has an affirmation",
    });
  }

  return prisma.affirmation.create({
    data: body,
    select: { id: true, date: true, affirmation: true },
  });
});
