// Updates any subset of the signed-in user's display preferences.
import { z } from "zod";

const preferencesSchema = z
  .object({
    wallpaperParallax: z.boolean(),
  })
  .partial()
  .strict();

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) =>
    preferencesSchema.safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid preferences",
    });
  }

  return prisma.user.update({
    where: { id: user.id },
    data: body.data,
    select: { wallpaperParallax: true },
  });
});
