export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const { user } = await requireUserSession(event);

  // With `feedId`, returns that feed's latest items instead of the newest across all feeds.
  const { feedId } = getQuery(event);
  const onlyFeedId =
    typeof feedId === "string" && feedId.length > 0 ? feedId : undefined;

  // Feeds are refreshed by POST /api/rss/refresh, which the client calls when
  // `lastFetchedAt` is older than limits.rss.refreshMinutes.
  const feeds = await prisma.rssFeed.findMany({
    where: { userRssFeeds: { some: { userId: user.id } } },
    select: { lastFetchedAt: true },
  });

  // The stalest feed decides when a refresh is due. A feed never fetched
  // counts as due now.
  const lastFetchedAt = feeds.some((feed) => !feed.lastFetchedAt)
    ? null
    : (feeds
        .map((feed) => feed.lastFetchedAt!)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? null);

  const userFeeds = await prisma.userRssFeed.findMany({
    where: { userId: user.id, ...(onlyFeedId && { feedId: onlyFeedId }) },
    include: {
      feed: {
        include: {
          rssFeedItems: {
            orderBy: { pubDate: "desc" },
            take: limits.rss.itemsShown,
            select: {
              id: true,
              title: true,
              link: true,
              pubDate: true,
              description: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const items = userFeeds
    .flatMap((uf) =>
      uf.feed.rssFeedItems.map((item) => ({
        id: item.id,
        title: item.title,
        link: item.link,
        pubDate: item.pubDate,
        description: item.description,
        feedId: uf.feed.id,
        feedUrl: uf.feed.url,
        feedTitle: uf.feed.title,
      })),
    )
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())
    .slice(0, limits.rss.itemsShown);

  const reads = await prisma.rssFeedItemRead.findMany({
    where: { userId: user.id, itemId: { in: items.map((item) => item.id) } },
    select: { itemId: true },
  });
  const readIds = new Set(reads.map((r) => r.itemId));

  return {
    items: items.map((item) => ({ ...item, read: readIds.has(item.id) })),
    feedCount: feeds.length,
    lastFetchedAt,
  };
});
