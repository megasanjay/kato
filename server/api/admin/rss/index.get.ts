export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  await isAdmin(event);

  const staleBefore = new Date(
    Date.now() - limits.rss.staleHours * 60 * 60 * 1000,
  );

  // Only feeds someone subscribes to; the page counts everything else from
  // this list.
  const feeds = await prisma.rssFeed.findMany({
    where: { userRssFeeds: { some: {} } },
    orderBy: [{ lastFetchedAt: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      url: true,
      bypassCache: true,
      lastFetchedAt: true,
      createdAt: true,
      _count: {
        select: {
          userRssFeeds: true,
          rssFeedItems: true,
        },
      },
      rssFeedItems: {
        orderBy: { pubDate: "desc" },
        take: 1,
        select: { pubDate: true },
      },
    },
  });

  return {
    limits: {
      itemsPerFeed: limits.rss.itemsPerFeed,
      staleHours: limits.rss.staleHours,
      refreshMinutes: limits.rss.refreshMinutes,
    },
    feeds: feeds.map((feed) => ({
      id: feed.id,
      title: feed.title,
      url: feed.url,
      bypassCache: feed.bypassCache,
      subscriberCount: feed._count.userRssFeeds,
      itemCount: feed._count.rssFeedItems,
      lastFetchedAt: feed.lastFetchedAt,
      latestItemDate: feed.rssFeedItems[0]?.pubDate ?? null,
      createdAt: feed.createdAt,
      isStale: !feed.lastFetchedAt || feed.lastFetchedAt < staleBefore,
    })),
  };
});
