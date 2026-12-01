import { z } from "zod";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  // The client sends the earliest local date it cares about so completions
  // are filtered by the user's calendar, not the server's.
  const { from } = await getValidatedQuery(
    event,
    z.object({ from: dateString.optional() }).parse,
  );

  const habits = await prisma.habit.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      completions: {
        where: from ? { date: { gte: from } } : undefined,
        select: { date: true },
        orderBy: { date: "asc" },
      },
    },
  });

  return habits.map((habit) => ({
    id: habit.id,
    name: habit.name,
    completedDates: habit.completions.map((c) => c.date),
  }));
});
