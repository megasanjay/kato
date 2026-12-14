export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const wallpapers = await prisma.background.findMany({
    // Landscape before portrait within a day.
    orderBy: [{ date: "desc" }, { orientation: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      date: true,
      orientation: true,
      url: true,
      description: true,
      authorName: true,
      username: true,
      unsplashUrl: true,
      portfolioUrl: true,
      city: true,
      country: true,
      colorMode: true,
      blurhash: true,
      theme: true,
      parallax: true,
      focalY: true,
      createdAt: true,
    },
  });

  return wallpapers.map(({ blurhash, theme, ...wallpaper }) => ({
    ...wallpaper,
    colorMode: resolveWallpaperColorMode(wallpaper.colorMode, blurhash),
    parallax: resolveWallpaperParallax(wallpaper.parallax, theme),
  }));
});
