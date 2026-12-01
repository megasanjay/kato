import { z } from "zod";

export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const schema = z.object({
    name: z.string().trim().min(1).max(limits.text.habitMaxLength),
  });
  const { user } = await requireUserSession(event);
  const { id } = event.context.params as { id: string };

  const body = await readValidatedBody(event, schema.parse);

  const habit = await prisma.habit.findUnique({ where: { id } });

  if (!habit || habit.userId !== user.id) {
    throw createError({ statusCode: 404, message: "Habit not found" });
  }

  return prisma.habit.update({
    where: { id },
    data: { name: body.name },
    select: { id: true, name: true },
  });
});
