import { z } from "zod";

const schema = z.object({
  // Local calendar day on the client, "YYYY-MM-DD".
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completed: z.boolean(),
});

// Marks or unmarks a habit as done for a given day. Idempotent either way.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const { id } = event.context.params as { id: string };

  const body = await readValidatedBody(event, schema.parse);

  const habit = await prisma.habit.findUnique({ where: { id } });

  if (!habit || habit.userId !== user.id) {
    throw createError({ statusCode: 404, message: "Habit not found" });
  }

  if (body.completed) {
    await prisma.habitCompletion.upsert({
      where: { habitId_date: { habitId: id, date: body.date } },
      update: {},
      create: { habitId: id, date: body.date },
    });
  } else {
    await prisma.habitCompletion.deleteMany({
      where: { habitId: id, date: body.date },
    });
  }

  return { success: true, date: body.date, completed: body.completed };
});
