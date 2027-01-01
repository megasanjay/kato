export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const { id } = event.context.params as { id: string };

  const affirmation = await prisma.affirmation.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!affirmation) {
    throw createError({ statusCode: 404, message: "Affirmation not found" });
  }

  await prisma.affirmation.delete({ where: { id } });

  return { success: true };
});
