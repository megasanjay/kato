/**
 * Daily fallback for the in-app scheduled task (server/tasks/rss/refresh.ts).
 * Refreshes stale and bypass-cache feeds, then keeps only the latest items per
 * feed. Feeds the app already refreshed recently are skipped.
 */

import "dotenv/config";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { refreshDueFeeds } from "../server/utils/rss";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Keep in sync with runtimeConfig.public.limits.rss in nuxt.config.ts.
const RSS_LIMITS = {
  itemsPerFeed: 20,
  feedTitleMaxLength: 200,
  itemTitleMaxLength: 500,
  itemDescriptionMaxLength: 1000,
};
const REFRESH_MINUTES = 60;

const main = async () => {
  const result = await refreshDueFeeds(prisma, {
    limits: RSS_LIMITS,
    refreshMinutes: REFRESH_MINUTES,
  });

  console.log(
    `Refreshed ${result.refreshed} of ${result.due} due feeds (${result.failed} failed).`,
  );

  await prisma.$disconnect();
};

main().catch(async (cause) => {
  console.error(cause);
  await prisma.$disconnect();
  process.exit(1);
});
