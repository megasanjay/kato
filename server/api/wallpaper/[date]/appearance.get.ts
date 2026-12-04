// Per-wallpaper display settings for the home page (currently the color mode).
export default defineEventHandler(async (event) => {
  const { date } = event.context.params as { date: string };

  // Validate the date format (YYYY-MM-DD)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw createError({
      message: "Invalid date format. Expected YYYY-MM-DD.",
      statusCode: 400,
    });
  }

  const orientation = parseWallpaperOrientation(getQuery(event).orientation);

  const wallpaper = pickWallpaperOrientation(
    await prisma.background.findMany({
      where: {
        date,
      },
      orderBy: { createdAt: "desc" },
      select: {
        colorMode: true,
        blurhash: true,
        orientation: true,
      },
    }),
    orientation,
  );

  if (!wallpaper) {
    throw createError({
      message: "No wallpaper found for the specified date",
      statusCode: 404,
    });
  }

  return {
    colorMode: resolveWallpaperColorMode(
      wallpaper.colorMode,
      wallpaper.blurhash,
    ),
  };
});
