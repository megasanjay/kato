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

  const items = await prisma.rssFeedItem.findMany({
    where: {
      feed: { userRssFeeds: { some: { userId: user.id } } },
      ...(onlyFeedId && { feedId: onlyFeedId }),
    },
    orderBy: [{ pubDate: "desc" }, { createdAt: "desc" }],
    take: limits.rss.itemsShown,
    select: {
      id: true,
      title: true,
      link: true,
      pubDate: true,
      description: true,
      feed: { select: { id: true, url: true, title: true } },
      reads: { where: { userId: user.id }, select: { itemId: true } },
    },
  });

  return {
    items: items.map(({ feed, reads, ...item }) => ({
      ...item,
      feedId: feed.id,
      feedUrl: feed.url,
      feedTitle: feed.title,
      read: reads.length > 0,
    })),
    feedCount: feeds.length,
    lastFetchedAt,
  };
});
