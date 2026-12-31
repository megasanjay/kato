// Fetching, parsing and storing RSS/Atom feeds. Auto-imported in server code,
// and also imported directly by scripts/refresh-rss-feeds.ts, so it must only
// use explicit imports and take the Prisma client as an argument.
import { lookup as dnsLookup } from "node:dns";
import type { LookupAddress, LookupOptions } from "node:dns";
import { get as httpGet } from "node:http";
import type { IncomingMessage } from "node:http";
import { get as httpsGet } from "node:https";
import { BlockList, isIP } from "node:net";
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
const MAX_REDIRECTS = 5;
// Feeds bigger than this are almost certainly not feeds; cap memory use.
const MAX_FEED_BYTES = 5 * 1024 * 1024;

// Addresses a user-supplied feed URL must never reach (SSRF protection):
// loopback, private networks, link-local (cloud metadata), CGNAT, etc.
const blockedAddresses = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blockedAddresses.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  // These four embed an IPv4 address, which BlockList doesn't check against the
  // IPv4 rules above. Blocking NAT64 means feeds can't load on an IPv6-only host
  // that relies on it.
  ["::", 96], // IPv4-compatible (deprecated), plus :: and ::1.
  ["64:ff9b::", 96], // NAT64.
  ["64:ff9b:1::", 48], // Local-use NAT64.
  ["2002::", 16], // 6to4.
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blockedAddresses.addSubnet(net, prefix, "ipv6");
}

const isBlockedAddress = (address: string): boolean => {
  const family = isIP(address);

  // BlockList applies the IPv4 rules to IPv4-mapped IPv6 addresses itself, in
  // both forms (::ffff:127.0.0.1 and ::ffff:7f00:1).
  if (family === 6) return blockedAddresses.check(address, "ipv6");

  return family === 4 ? blockedAddresses.check(address, "ipv4") : true;
};

// DNS lookup for outgoing feed requests that refuses non-public addresses.
// Node's socket calls this to resolve the host it is about to connect to, so
// the checked address is the one used: a hostname can't pass a check with a
// public IP and then rebind to a private one for the real connection.
const publicOnlyLookup = ((
  hostname: string,
  options: LookupOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    address: string | LookupAddress[],
    family?: number,
  ) => void,
) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "");

    if (
      addresses.length === 0 ||
      addresses.some((a) => isBlockedAddress(a.address))
    ) {
      return callback(
        Object.assign(
          new Error(`Refusing to fetch non-public host ${hostname}`),
          { code: "EBLOCKED" },
        ),
        "",
      );
    }

    if (options.all) return callback(null, addresses);

    callback(null, addresses[0]!.address, addresses[0]!.family);
  });
}) as typeof dnsLookup;

// Throws unless the URL is http(s) and not a literal non-public IP.
const assertFetchableUrl = (url: URL): void => {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Unsupported protocol ${url.protocol}`);
  }

  // Sockets skip DNS (and so publicOnlyLookup) for IP literals; check them here.
  const host = url.hostname.replace(/^\[|\]$/g, "");

  if (isIP(host) && isBlockedAddress(host)) {
    throw new Error(`Refusing to fetch non-public host ${url.hostname}`);
  }
};

type FetchResult = {
  status: number;
  location?: string;
  body: IncomingMessage;
};

const requestOnce = (url: URL, signal: AbortSignal): Promise<FetchResult> =>
  new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsGet : httpGet)(
      url,
      {
        headers: { "User-Agent": USER_AGENT },
        lookup: publicOnlyLookup,
        signal,
      },
      (response) =>
        resolve({
          status: response.statusCode ?? 0,
          location: response.headers.location,
          body: response,
        }),
    );

    request.on("error", reject);
  });

// Reads a response body as text, failing once it passes MAX_FEED_BYTES.
const readLimitedText = async (body: IncomingMessage): Promise<string> => {
  const declared = Number(body.headers["content-length"]);

  if (declared > MAX_FEED_BYTES) {
    body.destroy();
    throw new Error("Feed is too large");
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of body as AsyncIterable<Buffer>) {
    total += chunk.byteLength;

    if (total > MAX_FEED_BYTES) {
      body.destroy();
      throw new Error("Feed is too large");
    }

    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf8");
};

// Downloads a feed URL as text, following up to MAX_REDIRECTS redirects. Every
// hop goes through the same SSRF checks, and the whole download (redirects
// included) shares one timeout.
const fetchPublicText = async (raw: string): Promise<string> => {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = new URL(raw);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertFetchableUrl(url);

    const { status, location, body } = await requestOnce(url, signal);

    if (status >= 300 && status < 400 && location) {
      body.resume();
      url = new URL(location, url);
      continue;
    }

    if (status < 200 || status >= 300) {
      body.resume();
      throw new Error(`HTTP ${status}`);
    }

    return readLimitedText(body);
  }

  throw new Error("Too many redirects");
};

// Keeps only absolute http(s) links, so a feed can't plant javascript: URLs.
const sanitizeLink = (raw: string): string => {
  try {
    const url = new URL(raw);

    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : "";
  } catch {
    return "";
  }
};

const parser = new Parser();

export const normalizeFeedUrl = (raw: string): string => {
  const parsed = new URL(raw.trim());
  const path = parsed.pathname.replace(/\/$/, "");

  return `${parsed.protocol}//${parsed.host}${path}`.toLowerCase();
};

// Named entities feeds commonly use. Numeric ones (&#8217; &#x2019;) are
// decoded generically in decodeEntities.
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  bull: "•",
  middot: "·",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  times: "×",
  eacute: "é",
};

// Decodes HTML entities in one pass, so "&amp;lt;" becomes "&lt;" rather than
// "<". Feeds often put entities inside CDATA, where the XML parser leaves them
// as-is. Unknown or invalid entities are kept as written.
const decodeEntities = (text: string): string =>
  text.replace(/&(#\d+|#x[\da-f]+|[a-z]+\d*);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const isHex = entity[1] === "x" || entity[1] === "X";
      const code = Number.parseInt(
        entity.slice(isHex ? 2 : 1),
        isHex ? 16 : 10,
      );

      return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
        ? String.fromCodePoint(code)
        : match;
    }

    // Named entities are case-sensitive (&Eacute; is not &eacute;).
    return NAMED_ENTITIES[entity] ?? match;
  });

// Matches comments, then tags, where a quoted attribute value may contain ">".
// The last branch catches tags with unbalanced quotes.
const HTML_TAG =
  /<!--[\s\S]*?-->|<(?=[a-z/!?])(?:"[^"]*"|'[^']*'|[^'"<>])*>|<(?=[a-z/!?])[^<>]*>/gi;

// The result is plain text, not safe HTML: decoding can bring back "<" and ">".
const stripHtml = (html: string): string =>
  decodeEntities(html.replace(HTML_TAG, " ")).replace(/\s+/g, " ").trim();

// Dates are cut off at now. Some feeds date posts in the future (BBC trailers
// use the air date), which would pin them to the top of the list until then.
const parseDate = (raw: unknown): Date => {
  const now = new Date();
  if (!raw) return now;
  const d = new Date(String(raw).trim());

  return isNaN(d.getTime()) || d > now ? now : d;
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

// Identifies an item across refreshes: by link, or title + date when there is none.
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
    xml = await fetchPublicText(url);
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
          link: sanitizeLink(extractLink(item)),
          pubDate: parseDate(item.isoDate ?? item.pubDate),
          // Not contentSnippet: rss-parser strips its tags with a regex that
          // breaks on ">" inside attributes.
          description: stripHtml(String(item.content ?? summary ?? "")).slice(
            0,
            limits.itemDescriptionMaxLength,
          ),
        };
      }),
  };
};

/**
 * Fetches a feed, adds posts not seen before, corrects future dates, trims to
 * the newest `itemsPerFeed`, and updates the feed's title and lastFetchedAt.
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

  // Posts stored before parseDate had a cutoff can still have future dates, and
  // known posts aren't updated above. Use the time they were added instead.
  const futureItems = await db.rssFeedItem.findMany({
    where: { feedId: feed.id, pubDate: { gt: new Date() } },
    select: { id: true, createdAt: true },
  });

  for (const item of futureItems) {
    await db.rssFeedItem.updateMany({
      where: { id: item.id },
      data: { pubDate: item.createdAt },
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
 * Refreshes every subscribed feed not fetched in `refreshMinutes`, or in
 * `bypassMinutes` for bypass-cache feeds (set by admins).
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
      where: {
        bypassCache: true,
        userRssFeeds: { some: {} },
        OR: notFetchedSince(bypassBefore),
      },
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

/** Refreshes this user's subscribed feeds not fetched in `refreshMinutes`. */
export const refreshUserFeeds = async (
  db: PrismaClient,
  userId: string,
  { limits, refreshMinutes }: { limits: RssLimits; refreshMinutes: number },
) => {
  const staleBefore = new Date(Date.now() - refreshMinutes * 60_000);

  const staleFeeds = await db.rssFeed.findMany({
    where: {
      userRssFeeds: { some: { userId } },
      OR: [{ lastFetchedAt: null }, { lastFetchedAt: { lt: staleBefore } }],
    },
    select: { id: true, url: true },
  });

  const { refreshed, failed } = await refreshStaleFeeds(db, staleFeeds, {
    limits,
    staleBefore,
  });

  return { due: staleFeeds.length, refreshed, failed };
};
