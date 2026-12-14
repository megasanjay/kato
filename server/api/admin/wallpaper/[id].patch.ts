import { z } from "zod";

const schema = z
  .object({
    colorMode: z.enum(WALLPAPER_COLOR_MODES),
    parallax: z.boolean(),
    focalY: z.number().int().min(0).max(100),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Nothing to update");

export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const { id } = event.context.params as { id: string };

  if (!id) {
    throw createError({ statusCode: 400, message: "Invalid wallpaper id" });
  }

  const body = await readValidatedBody(event, schema.parse);

  const wallpaper = await prisma.background.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!wallpaper) {
    throw createError({ statusCode: 404, message: "Wallpaper not found" });
  }

  return prisma.background.update({
    where: { id },
    data: body,
    select: {
      id: true,
      colorMode: true,
      parallax: true,
      focalY: true,
    },
  });
});
