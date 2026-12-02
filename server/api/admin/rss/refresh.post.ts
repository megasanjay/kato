import { z } from "zod";

const schema = z.object({
  // Omit to refresh every subscribed feed.
  feedId: z.string().min(1).optional(),
});

// Manual refresh from the admin page. Ignores the stale check: every chosen
// feed is fetched now. Feeds are still claimed first, so a refresh already in
// flight elsewhere isn't duplicated.
export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  await isAdmin(event);

  const { feedId } = await readValidatedBody(event, schema.parse);

  const feeds = await prisma.rssFeed.findMany({
    where: feedId ? { id: feedId } : { userRssFeeds: { some: {} } },
    select: { id: true, url: true },
  });

  if (feedId && feeds.length === 0) {
    throw createError({ statusCode: 404, statusMessage: "Feed not found" });
  }

  const { refreshed, failed } = await refreshStaleFeeds(prisma, feeds, {
    limits: limits.rss,
    staleBefore: new Date(),
  });

  return { total: feeds.length, refreshed, failed };
});
