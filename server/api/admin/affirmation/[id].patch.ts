import { z } from "zod";

const schema = z.object({
  affirmation: z.string().trim().min(1).max(AFFIRMATION_MAX_LENGTH),
});

export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const { id } = event.context.params as { id: string };
  const body = await readValidatedBody(event, schema.parse);

  const affirmation = await prisma.affirmation.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!affirmation) {
    throw createError({ statusCode: 404, message: "Affirmation not found" });
  }

  return prisma.affirmation.update({
    where: { id },
    data: body,
    select: { id: true, date: true, affirmation: true },
  });
});
