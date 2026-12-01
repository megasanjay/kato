import { z } from "zod";

export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const schema = z.object({
    name: z.string().trim().min(1).max(limits.text.habitMaxLength),
  });
  const { user } = await requireUserSession(event);

  const body = await readValidatedBody(event, schema.parse);

  const count = await prisma.habit.count({ where: { userId: user.id } });

  if (count >= limits.habit.habitLimit) {
    throw createError({
      statusCode: 429,
      statusMessage: "Habit limit reached",
    });
  }

  const habit = await prisma.habit.create({
    data: {
      userId: user.id,
      name: body.name,
    },
    select: { id: true, name: true },
  });

  return { ...habit, completedDates: [] as string[] };
});
