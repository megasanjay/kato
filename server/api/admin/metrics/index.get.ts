// Site-wide overview. Detail for wallpapers, RSS, and individual users lives on
// their own admin pages; this only keeps the numbers worth checking at a glance.
const SIGNUP_WEEKS = 12;

export default defineEventHandler(async (event) => {
  const {
    public: { limits },
  } = useRuntimeConfig(event);
  await isAdmin(event);

  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
  const staleBefore = new Date(now - limits.rss.staleHours * 60 * 60 * 1000);

  const [
    users,
    todosLastWeek,
    notesLastWeek,
    countdownsLastWeek,
    habitCheckInsLastWeek,
    lastScheduledWallpaper,
    todayWallpaperCount,
    subscribedFeeds,
    staleFeeds,
  ] = await prisma.$transaction([
    prisma.user.findMany({
      select: {
        createdAt: true,
        totpEnabled: true,
        _count: {
          select: {
            todos: true,
            notes: true,
            countdowns: true,
            habits: true,
          },
        },
      },
    }),
    prisma.todo.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.note.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.countdown.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.habitCompletion.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.background.findFirst({
      where: { date: { gte: today } },
      orderBy: { date: "desc" },
      select: { date: true },
    }),
    prisma.background.count({ where: { date: today } }),
    prisma.rssFeed.count({ where: { userRssFeeds: { some: {} } } }),
    prisma.rssFeed.count({
      where: {
        userRssFeeds: { some: {} },
        OR: [{ lastFetchedAt: null }, { lastFetchedAt: { lt: staleBefore } }],
      },
    }),
  ]);

  const userCount = users.length;

  // Signups bucketed into weeks ending today, oldest first.
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const signupsByWeek = Array.from({ length: SIGNUP_WEEKS }, (_, index) => ({
    weekStart: new Date(now - (SIGNUP_WEEKS - index) * weekMs).toISOString(),
    count: 0,
  }));

  for (const user of users) {
    const weeksAgo = Math.floor((now - user.createdAt.getTime()) / weekMs);

    if (weeksAgo < SIGNUP_WEEKS) {
      signupsByWeek[SIGNUP_WEEKS - 1 - weeksAgo]!.count += 1;
    }
  }

  const contentType = (
    key: "todos" | "notes" | "countdowns" | "habits",
    label: string,
    limit: number,
    createdLastWeek: number,
  ) => {
    const warnAt = Math.ceil((limit * limits.itemWarnThreshold) / 100);
    const total = users.reduce((sum, user) => sum + user._count[key], 0);

    return {
      key,
      label,
      total,
      limit,
      createdLastWeek,
      averagePerUser: userCount ? Number((total / userCount).toFixed(1)) : 0,
      usersNearLimit: users.filter(
        (user) => user._count[key] >= warnAt && user._count[key] < limit,
      ).length,
      usersAtLimit: users.filter((user) => user._count[key] >= limit).length,
    };
  };

  const scheduledThrough = lastScheduledWallpaper?.date ?? null;

  return {
    generatedAt: new Date(now).toISOString(),
    users: {
      total: userCount,
      twoFactor: users.filter((user) => user.totpEnabled).length,
      newLast30Days: users.filter((user) => user.createdAt >= monthAgo).length,
      signupsByWeek,
    },
    content: [
      contentType("todos", "Todos", limits.itemLimit, todosLastWeek),
      contentType("notes", "Notes", limits.itemLimit, notesLastWeek),
      contentType(
        "countdowns",
        "Countdowns",
        limits.itemLimit,
        countdownsLastWeek,
      ),
      // Habits count check-ins instead of new habits as weekly activity.
      contentType(
        "habits",
        "Habits",
        limits.habit.habitLimit,
        habitCheckInsLastWeek,
      ),
    ],
    health: {
      wallpaper: {
        hasToday: todayWallpaperCount > 0,
        scheduledThrough,
        runwayDays: scheduledThrough
          ? Math.round(
              (new Date(scheduledThrough).getTime() -
                new Date(today).getTime()) /
                (24 * 60 * 60 * 1000),
            )
          : 0,
      },
      rss: {
        subscribedFeeds,
        staleFeeds,
      },
    },
  };
});
