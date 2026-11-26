export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const wallpapers = await prisma.background.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      date: true,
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
      createdAt: true,
    },
  });

  return wallpapers.map(({ blurhash, ...wallpaper }) => ({
    ...wallpaper,
    colorMode: resolveWallpaperColorMode(wallpaper.colorMode, blurhash),
  }));
});
