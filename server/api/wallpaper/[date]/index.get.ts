export default defineEventHandler(async (event) => {
  const { date } = event.context.params as { date: string };

  if (!date) {
    throw createError({
      message: "Invalid date",
      statusCode: 400,
    });
  }

  const orientation = parseWallpaperOrientation(getQuery(event).orientation);

  const dayWallpapers = await prisma.background.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      username: true,
      city: true,
      country: true,
      date: true,
      description: true,
      url: true,
      unsplashUrl: true,
      authorName: true,
      portfolioUrl: true,
      blurhash: true,
      imageID: true,
      theme: true,
      parallax: true,
      focalY: true,
      orientation: true,
    },
    where: {
      date,
    },
  });

  const image = pickWallpaperOrientation(dayWallpapers, orientation);

  if (!image) {
    throw createError({
      message: "No image found for the specified date",
      statusCode: 404,
    });
  }

  const { imageID, theme, parallax, ...wallpaper } = image;

  // Checked separately so the depth map bytes are never loaded here. Skipped
  // for wallpapers shown flat (space shots, or turned off by an admin).
  const hasDepthMap =
    resolveWallpaperParallax(parallax, theme) &&
    (await prisma.background.count({
      where: { imageID, depthMap: { not: null } },
    })) > 0;

  return JSON.stringify({
    ...wallpaper,
    depthMapUrl: hasDepthMap
      ? `/api/wallpaper/depth/${encodeURIComponent(imageID)}`
      : null,
  });
});
