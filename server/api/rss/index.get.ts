// How long a request waits for stale feeds before answering with what's stored.
// Refreshes still running carry on in the background and show up next load.
const REFRESH_WAIT_MS = 3000;

/** Refreshes this user's feeds that are older than `refreshMinutes`. */
const refreshUserFeeds = async (
  userId: string,
  limits: RssLimits & { refreshMinutes: number },
) => {
  const staleBefore = new Date(Date.now() - limits.refreshMinutes * 60_000);

  const staleFeeds = await prisma.rssFeed.findMany({
    where: {
      userRssFeeds: { some: { userId } },
      OR: [{ lastFetchedAt: null }, { lastFetchedAt: { lt: staleBefore } }],
    },
    select: { id: true, url: true },
  });

  if (staleFeeds.length === 0) return;

  const refresh = refreshStaleFeeds(prisma, staleFeeds, {
    limits,
    staleBefore,
  }).catch((cause) => console.error("Failed to refresh RSS feeds:", cause));

  let timer: ReturnType<typeof setTimeout> | undefined;

  await Promise.race([
    refresh,
    new Promise((resolve) => {
      timer = setTimeout(resolve, REFRESH_WAIT_MS);
    }),
  ]);

  clearTimeout(timer);
};

export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const { user } = await requireUserSession(event);

  // With `feedId`, returns that feed's latest items instead of the newest across all feeds.
  const { feedId } = getQuery(event);
  const onlyFeedId =
    typeof feedId === "string" && feedId.length > 0 ? feedId : undefined;

  await refreshUserFeeds(user.id, limits.rss);

  const userFeeds = await prisma.userRssFeed.findMany({
    where: { userId: user.id, ...(onlyFeedId && { feedId: onlyFeedId }) },
    include: {
      feed: {
        include: {
          rssFeedItems: {
            orderBy: { pubDate: "desc" },
            take: limits.rss.itemsPerFeed,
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

  return userFeeds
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
    .slice(0, limits.rss.itemsPerFeed);
});
