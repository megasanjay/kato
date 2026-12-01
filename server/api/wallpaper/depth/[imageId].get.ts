// Serves a wallpaper's parallax depth map (grayscale PNG). Keyed by the
// Unsplash image ID rather than the date, so the URL changes whenever an admin
// swaps the photo and the response can be cached forever.
export default defineEventHandler(async (event) => {
  const { imageId } = event.context.params as { imageId: string };

  if (!imageId) {
    throw createError({ message: "Invalid image id", statusCode: 400 });
  }

  const wallpaper = await prisma.background.findUnique({
    where: { imageID: imageId },
    select: { depthMap: true },
  });

  if (!wallpaper?.depthMap) {
    throw createError({
      message: "No depth map found for this wallpaper",
      statusCode: 404,
    });
  }

  setResponseHeader(
    event,
    "Cache-Control",
    "public, max-age=31536000, immutable",
  );

  return send(event, Buffer.from(wallpaper.depthMap), "image/png");
});
