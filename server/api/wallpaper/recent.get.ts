// The most recent wallpapers up to and including a given day, newest first.
// `before` is the caller's local date so the list matches the wallpaper they see,
// and `orientation` picks portrait (phones) or landscape photos.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_LIMIT = 7;
const MAX_LIMIT = 14;

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const before = typeof query.before === "string" ? query.before : "";

  if (!DATE_PATTERN.test(before)) {
    throw createError({
      message: "Invalid date format. Expected YYYY-MM-DD.",
      statusCode: 400,
    });
  }

  const requested = Number(query.limit ?? DEFAULT_LIMIT);
  const limit = Number.isInteger(requested)
    ? Math.min(Math.max(requested, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  const orientation = parseWallpaperOrientation(query.orientation);

  // Up to two wallpapers per day (landscape and portrait), so fetch enough
  // rows for `limit` days and keep one per day in the wanted orientation.
  const rows = await prisma.background.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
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
      orientation: true,
      focalY: true,
    },
    take: limit * WALLPAPER_ORIENTATIONS.length,
    // Dates are stored as YYYY-MM-DD, so string comparison is chronological.
    where: { date: { lte: before } },
  });

  const byDate = new Map<string, typeof rows>();
  for (const row of rows) {
    byDate.set(row.date, [...(byDate.get(row.date) ?? []), row]);
  }

  return [...byDate.values()].slice(0, limit).map((dayWallpapers) => {
    const { orientation: _orientation, ...wallpaper } =
      pickWallpaperOrientation(dayWallpapers, orientation)!;

    return wallpaper;
  });
});
