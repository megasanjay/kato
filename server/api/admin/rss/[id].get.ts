// Extra detail for the admin RSS side panel: newest items and who subscribes.
export default defineEventHandler(async (event) => {
  await isAdmin(event);

  const { id } = event.context.params as { id: string };

  const feed = await prisma.rssFeed.findUnique({
    where: { id },
    select: {
      id: true,
      rssFeedItems: {
        orderBy: { pubDate: "desc" },
        take: 8,
        select: { id: true, title: true, link: true, pubDate: true },
      },
      userRssFeeds: {
        orderBy: { createdAt: "asc" },
        select: {
          createdAt: true,
          user: { select: { id: true, username: true, firstName: true } },
        },
      },
    },
  });

  if (!feed) {
    throw createError({ statusCode: 404, statusMessage: "Feed not found" });
  }

  return {
    id: feed.id,
    recentItems: feed.rssFeedItems,
    subscribers: feed.userRssFeeds.map((subscription) => ({
      ...subscription.user,
      subscribedAt: subscription.createdAt,
    })),
  };
});
