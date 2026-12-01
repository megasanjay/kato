// The most recent wallpapers up to and including a given day, newest first.
// `before` is the caller's local date so the list matches the wallpaper they see.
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

  return prisma.background.findMany({
    distinct: ["date"],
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
    },
    take: limit,
    // Dates are stored as YYYY-MM-DD, so string comparison is chronological.
    where: { date: { lte: before } },
  });
});
