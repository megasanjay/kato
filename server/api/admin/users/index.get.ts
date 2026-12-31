export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  await isAdmin(event);

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      admin: true,
      totpEnabled: true,
      totpFailedAttempts: true,
      totpLockedUntil: true,
      wallpaperParallax: true,
      createdAt: true,
      updatedAt: true,
      currentView: { select: { tabName: true } },
      _count: {
        select: {
          todos: true,
          notes: true,
          countdowns: true,
          habits: true,
          userRssFeeds: true,
        },
      },
    },
  });

  // Filter in the database so the pending secrets are never loaded here.
  const pendingUsers = await prisma.user.findMany({
    where: { totpEnabled: false, totpPendingSecret: { not: null } },
    select: { id: true },
  });
  const pendingUserIds = new Set(pendingUsers.map((user) => user.id));

  const now = new Date();

  return users.map((user) => ({
    id: user.id,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    admin: user.admin,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    // Only expose status flags here, never the TOTP secrets themselves.
    twoFactor: {
      enabled: user.totpEnabled,
      setupPending: pendingUserIds.has(user.id),
      failedAttempts: user.totpFailedAttempts,
      lockedUntil:
        user.totpLockedUntil && user.totpLockedUntil > now
          ? user.totpLockedUntil
          : null,
    },
    preferences: {
      currentTab: user.currentView?.tabName ?? null,
      wallpaperParallax: user.wallpaperParallax,
    },
    counts: {
      habits: user._count.habits,
      rssFeeds: user._count.userRssFeeds,
    },
    limits: {
      todos: { current: user._count.todos, max: limits.itemLimit },
      notes: { current: user._count.notes, max: limits.itemLimit },
      countdowns: { current: user._count.countdowns, max: limits.itemLimit },
    },
  }));
});
