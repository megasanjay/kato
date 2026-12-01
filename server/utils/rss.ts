/**
 * Fetching, parsing and storing RSS/Atom feeds. Auto-imported in server code,
 * and also imported directly by scripts/refresh-rss-feeds.ts, so it must only
 * use explicit imports and take the Prisma client as an argument.
 */
import Parser from "rss-parser";
import type { PrismaClient } from "../../shared/generated/client";

export type RssLimits = {
  itemsPerFeed: number;
  feedTitleMaxLength: number;
  itemTitleMaxLength: number;
  itemDescriptionMaxLength: number;
};

export type FetchedFeedItem = {
  title: string;
  link: string;
  pubDate: Date;
  description: string;
};

export type FetchedFeed = {
  title: string;
  items: FetchedFeedItem[];
};

/** Thrown when a feed can't be downloaded or read as RSS/Atom. */
export class FeedFetchError extends Error {}

const FETCH_TIMEOUT_MS = 10_000;
const REFRESH_CONCURRENCY = 4;
const USER_AGENT = "Mozilla/5.0 (compatible; KatoRSS/1.0)";

const parser = new Parser();

export const normalizeFeedUrl = (raw: string): string => {
  const parsed = new URL(raw.trim());
  const path = parsed.pathname.replace(/\/$/, "");

  return `${parsed.protocol}//${parsed.host}${path}`.toLowerCase();
};

const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, String.fromCharCode(34))
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const parseDate = (raw: unknown): Date => {
  if (!raw) return new Date();
  const d = new Date(String(raw).trim());

  return isNaN(d.getTime()) ? new Date() : d;
};

const asText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getObjectHref = (value: unknown): string => {
  if (!value || typeof value !== "object") return "";

  const record = value as Record<string, unknown>;
  const direct = asText(record.href) || asText(record["@_href"]);

  if (direct.length > 0) return direct;

  const attrs = record.$ as Record<string, unknown> | undefined;

  return asText(attrs?.href);
};

const getObjectValue = (value: unknown): string => {
  if (!value || typeof value !== "object") return "";

  const record = value as Record<string, unknown>;

  return asText(record["#text"]) || asText(record._) || asText(record.value);
};

const extractLink = (item: Parser.Item): string => {
  const direct = asText(item.link);

  if (direct.length > 0) return direct;

  const record = item as Record<string, unknown>;

  const fromLinkObject = getObjectHref(record.link);

  if (fromLinkObject.length > 0) return fromLinkObject;

  const atomLink = record["atom:link"];

  if (Array.isArray(atomLink)) {
    const alternate = atomLink.find((entry) => {
      const obj = entry as Record<string, unknown>;
      const rel =
        asText(obj.rel) ||
        asText((obj.$ as Record<string, unknown> | undefined)?.rel);

      return rel.length === 0 || rel === "alternate";
    });

    const fromAlternate = getObjectHref(alternate);

    if (fromAlternate.length > 0) return fromAlternate;

    const fromFirst = getObjectHref(atomLink[0]);

    if (fromFirst.length > 0) return fromFirst;
  } else {
    const fromAtom = getObjectHref(atomLink);

    if (fromAtom.length > 0) return fromAtom;
  }

  const { enclosure } = record;

  if (Array.isArray(enclosure)) {
    const fromEnclosureArray = enclosure
      .map((entry) => {
        const obj = entry as Record<string, unknown>;

        return (
          asText(obj.url) ||
          asText((obj.$ as Record<string, unknown> | undefined)?.url)
        );
      })
      .find((url) => url.length > 0);

    if (fromEnclosureArray) return fromEnclosureArray;
  } else if (enclosure && typeof enclosure === "object") {
    const obj = enclosure as Record<string, unknown>;
    const fromEnclosure =
      asText(obj.url) ||
      asText((obj.$ as Record<string, unknown> | undefined)?.url);

    if (fromEnclosure.length > 0) return fromEnclosure;
  }

  return (
    asText(record.id) ||
    getObjectValue(record.id) ||
    asText(record.guid) ||
    getObjectValue(record.guid)
  );
};

/** Identifies an item across refreshes: by link, or title + date when there is none. */
const itemKey = (item: { link: string; title: string; pubDate: Date }) => {
  const link = item.link.trim();

  return link.length > 0
    ? `link:${link}`
    : `title:${item.title}|date:${item.pubDate.toISOString()}`;
};

/** Downloads and parses a feed. Throws a FeedFetchError if either step fails. */
export const fetchFeed = async (
  url: string,
  limits: RssLimits,
): Promise<FetchedFeed> => {
  let xml: string;

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    xml = await response.text();
  } catch (cause) {
    throw new FeedFetchError(`Could not fetch ${url}`, { cause });
  }

  let parsedFeed: Parser.Output<unknown>;

  try {
    parsedFeed = await parser.parseString(xml);
  } catch (cause) {
    throw new FeedFetchError(`Could not parse ${url}`, { cause });
  }

  return {
    title: stripHtml(String(parsedFeed.title ?? "")).slice(
      0,
      limits.feedTitleMaxLength,
    ),
    items: (parsedFeed.items ?? [])
      .slice(0, limits.itemsPerFeed)
      .map((item) => {
        const { summary } = item as Record<string, unknown>;

        return {
          title: stripHtml(String(item.title ?? "")).slice(
            0,
            limits.itemTitleMaxLength,
          ),
          link: extractLink(item),
          pubDate: parseDate(item.isoDate ?? item.pubDate),
          description: stripHtml(
            String(item.contentSnippet ?? item.content ?? summary ?? ""),
          ).slice(0, limits.itemDescriptionMaxLength),
        };
      }),
  };
};

/**
 * Fetches a feed, adds posts not seen before, trims to the newest
 * `itemsPerFeed`, and updates the feed's title and lastFetchedAt.
 */
export const refreshFeed = async (
  db: PrismaClient,
  feed: { id: string; url: string },
  limits: RssLimits,
) => {
  const fetched = await fetchFeed(normalizeFeedUrl(feed.url), limits);

  const existingItems = await db.rssFeedItem.findMany({
    where: { feedId: feed.id },
    select: { link: true, title: true, pubDate: true },
  });

  const seen = new Set(existingItems.map(itemKey));

  const newItems = fetched.items.filter((item) => {
    const key = itemKey(item);

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });

  if (newItems.length > 0) {
    await db.rssFeedItem.createMany({
      data: newItems.map((item) => ({ feedId: feed.id, ...item })),
    });
  }

  const sortedItems = await db.rssFeedItem.findMany({
    where: { feedId: feed.id },
    orderBy: [{ pubDate: "desc" }, { createdAt: "desc" }],
    select: { id: true },
  });

  const oldItemIds = sortedItems
    .slice(limits.itemsPerFeed)
    .map((item) => item.id);

  if (oldItemIds.length > 0) {
    await db.rssFeedItem.deleteMany({ where: { id: { in: oldItemIds } } });
  }

  await db.rssFeed.update({
    where: { id: feed.id },
    data: {
      // Keep the old title if the feed stopped sending one.
      ...(fetched.title && { title: fetched.title }),
      lastFetchedAt: new Date(),
    },
  });

  return { added: newItems.length, removed: oldItemIds.length };
};

/**
 * Refreshes whichever of these feeds were last fetched before `staleBefore`.
 *
 * Each feed is claimed first by moving its lastFetchedAt forward in a single
 * conditional update, so when many subscribers load at once only one request
 * fetches it. A failed fetch keeps the claim, which means a broken feed is
 * retried after the next interval rather than on every page load.
 */
export const refreshStaleFeeds = async (
  db: PrismaClient,
  feeds: { id: string; url: string }[],
  { limits, staleBefore }: { limits: RssLimits; staleBefore: Date },
) => {
  let refreshed = 0;
  let failed = 0;
  const queue = [...feeds];

  // A few feeds at a time, so a large backlog doesn't open hundreds of
  // connections or database queries at once.
  const worker = async () => {
    for (let feed = queue.shift(); feed; feed = queue.shift()) {
      try {
        const claim = await db.rssFeed.updateMany({
          where: {
            id: feed.id,
            OR: [
              { lastFetchedAt: null },
              { lastFetchedAt: { lt: staleBefore } },
            ],
          },
          data: { lastFetchedAt: new Date() },
        });

        if (claim.count === 0) continue;

        await refreshFeed(db, feed, limits);
        refreshed++;
      } catch (cause) {
        failed++;
        console.error(`Failed to refresh RSS feed ${feed.url}:`, cause);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(REFRESH_CONCURRENCY, feeds.length) }, worker),
  );

  return { refreshed, failed };
};

/**
 * Refreshes every subscribed feed not fetched in `refreshMinutes`, plus
 * bypass-cache feeds (set by admins) on a much shorter interval.
 */
export const refreshDueFeeds = async (
  db: PrismaClient,
  {
    limits,
    refreshMinutes,
    bypassMinutes = 10,
  }: { limits: RssLimits; refreshMinutes: number; bypassMinutes?: number },
) => {
  const now = Date.now();
  const staleBefore = new Date(now - refreshMinutes * 60_000);
  const bypassBefore = new Date(now - bypassMinutes * 60_000);
  const notFetchedSince = (date: Date) => [
    { lastFetchedAt: null },
    { lastFetchedAt: { lt: date } },
  ];

  const [staleFeeds, bypassFeeds] = await Promise.all([
    db.rssFeed.findMany({
      where: {
        bypassCache: false,
        userRssFeeds: { some: {} },
        OR: notFetchedSince(staleBefore),
      },
      select: { id: true, url: true },
    }),
    db.rssFeed.findMany({
      where: { bypassCache: true, OR: notFetchedSince(bypassBefore) },
      select: { id: true, url: true },
    }),
  ]);

  const stale = await refreshStaleFeeds(db, staleFeeds, {
    limits,
    staleBefore,
  });
  const bypass = await refreshStaleFeeds(db, bypassFeeds, {
    limits,
    staleBefore: bypassBefore,
  });

  return {
    due: staleFeeds.length + bypassFeeds.length,
    refreshed: stale.refreshed + bypass.refreshed,
    failed: stale.failed + bypass.failed,
  };
};
