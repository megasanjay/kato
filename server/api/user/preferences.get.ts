// Display preferences for the signed-in user.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const preferences = await prisma.user.findUnique({
    where: { id: user.id },
    select: { wallpaperParallax: true },
  });

  if (!preferences) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  return preferences;
});
