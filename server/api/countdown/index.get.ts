export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const countdowns = await prisma.countdown.findMany({
    where: { userId: user.id },
    orderBy: [{ targetDate: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      targetDate: true,
      recurring: true,
      recurrenceUnit: true,
      recurrenceValue: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // Same order the countdown tab displays, so the list doesn't jump on load.
  return sortCountdowns(countdowns, Date.now());
});
