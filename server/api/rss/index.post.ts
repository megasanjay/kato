import { z } from "zod";

const schema = z.object({
  url: z.url({ protocol: /^https?$/ }),
});

const isUniqueViolation = (cause: unknown) =>
  Boolean(
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    (cause as { code?: string }).code === "P2002",
  );

export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const { user } = await requireUserSession(event);
  const body = await readValidatedBody(event, schema.parse);

  const userFeedCount = await prisma.userRssFeed.count({
    where: { userId: user.id },
  });

  if (userFeedCount >= limits.rss.userFeedLimit) {
    throw createError({
      statusCode: 403,
      statusMessage: `You can subscribe to at most ${limits.rss.userFeedLimit} feeds`,
    });
  }

  const normalizedUrl = normalizeFeedUrl(body.url);

  const existingFeed = await prisma.rssFeed.findUnique({
    where: { url: normalizedUrl },
    include: { _count: { select: { rssFeedItems: true } } },
  });

  if (existingFeed) {
    const alreadySubscribed = await prisma.userRssFeed.findUnique({
      where: {
        userId_feedId: { userId: user.id, feedId: existingFeed.id },
      },
    });

    if (alreadySubscribed) {
      throw createError({
        statusCode: 409,
        statusMessage: "Already subscribed to this feed",
      });
    }
  }

  // Fetch before writing anything, so a URL that isn't a feed leaves no
  // subscription or empty feed row behind.
  let fetched: FetchedFeed | null = null;

  if (!existingFeed || existingFeed._count.rssFeedItems === 0) {
    try {
      fetched = await fetchFeed(normalizedUrl, limits.rss);
    } catch (cause) {
      if (!(cause instanceof FeedFetchError)) throw cause;

      console.error("Failed to add RSS feed:", cause);
      throw createError({
        statusCode: 422,
        statusMessage: "Could not fetch or parse the RSS feed",
      });
    }
  }

  let feed: { id: string; url: string; title: string };

  try {
    feed = await prisma.$transaction(async (tx) => {
      const saved = await tx.rssFeed.upsert({
        where: { url: normalizedUrl },
        create: {
          url: normalizedUrl,
          title: fetched?.title ?? "",
          lastFetchedAt: fetched ? new Date() : null,
        },
        update: fetched
          ? { title: fetched.title, lastFetchedAt: new Date() }
          : {},
      });

      // Another request may have filled this feed while we were fetching.
      if (fetched?.items.length) {
        const itemCount = await tx.rssFeedItem.count({
          where: { feedId: saved.id },
        });

        if (itemCount === 0) {
          await tx.rssFeedItem.createMany({
            data: fetched.items.map((item) => ({ feedId: saved.id, ...item })),
          });
        }
      }

      await tx.userRssFeed.create({
        data: { userId: user.id, feedId: saved.id },
      });

      return saved;
    });
  } catch (cause) {
    if (isUniqueViolation(cause)) {
      throw createError({
        statusCode: 409,
        statusMessage: "Already subscribed to this feed",
      });
    }

    throw cause;
  }

  const items = await prisma.rssFeedItem.findMany({
    where: { feedId: feed.id },
    orderBy: { pubDate: "desc" },
    take: limits.rss.itemsPerFeed,
    select: {
      id: true,
      title: true,
      link: true,
      pubDate: true,
      description: true,
    },
  });

  return { id: feed.id, url: feed.url, title: feed.title, items };
});
