// Scheduled in nuxt.config.ts (nitro.scheduledTasks), so feeds stay fresh
// without an external cron. Safe to run on several replicas at once: each feed
// is claimed in the database before it's fetched.
export default defineTask({
  meta: {
    name: "rss:refresh",
    description: "Refresh RSS feeds that haven't been fetched recently",
  },
  async run() {
    const {
      public: { limits },
    } = useRuntimeConfig();

    const result = await refreshDueFeeds(prisma, {
      limits: limits.rss,
      refreshMinutes: limits.rss.refreshMinutes,
    });

    if (result.due > 0) {
      console.log(
        `[rss:refresh] ${result.refreshed} refreshed, ${result.failed} failed, ${result.due} due`,
      );
    }

    return { result };
  },
});
