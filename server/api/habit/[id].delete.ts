export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const { id } = event.context.params as { id: string };

  const habit = await prisma.habit.findUnique({ where: { id } });

  if (!habit || habit.userId !== user.id) {
    throw createError({ statusCode: 404, message: "Habit not found" });
  }

  await prisma.habit.delete({ where: { id } });

  return { success: true };
});
