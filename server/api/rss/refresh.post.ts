// Called by the client when its feeds are older than limits.rss.refreshMinutes.
// Only stale feeds are fetched, and each is claimed in the database first, so
// repeated or concurrent calls don't refetch anything.
export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  const { user } = await requireUserSession(event);

  return refreshUserFeeds(prisma, user.id, {
    limits: limits.rss,
    refreshMinutes: limits.rss.refreshMinutes,
  });
});
