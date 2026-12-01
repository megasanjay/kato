// A feed URL can carry a private token (paid podcasts, private repo feeds), so
// only feeds several people follow are shown to others.
const MIN_SUBSCRIBERS = 2;
const SUGGESTION_LIMIT = 12;

// Looks for more candidates than are shown, since some are dropped below.
const CANDIDATE_LIMIT = SUGGESTION_LIMIT * 3;

// Query strings and credentials are where feed tokens usually live.
const looksPrivate = (url: string) => {
  try {
    const parsed = new URL(url);

    return Boolean(parsed.search || parsed.username || parsed.password);
  } catch {
    return true;
  }
};

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  // Popular feeds this user doesn't follow yet, most followed first.
  const popular = await prisma.userRssFeed.groupBy({
    by: ["feedId"],
    where: {
      feed: {
        userRssFeeds: { none: { userId: user.id } },
        rssFeedItems: { some: {} },
      },
    },
    having: { feedId: { _count: { gte: MIN_SUBSCRIBERS } } },
    _count: { feedId: true },
    orderBy: [{ _count: { feedId: "desc" } }, { feedId: "asc" }],
    take: CANDIDATE_LIMIT,
  });

  if (popular.length === 0) return [];

  const feeds = await prisma.rssFeed.findMany({
    where: { id: { in: popular.map(({ feedId }) => feedId) } },
    select: { id: true, title: true, url: true },
  });

  const feedsById = new Map(feeds.map((feed) => [feed.id, feed]));

  return popular
    .flatMap(({ feedId, _count }) => {
      const feed = feedsById.get(feedId);

      if (!feed || looksPrivate(feed.url)) return [];

      return [{ ...feed, subscriberCount: _count.feedId }];
    })
    .slice(0, SUGGESTION_LIMIT);
});
