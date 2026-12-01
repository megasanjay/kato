export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;

  const settings =
    (await prisma.staticCountdownInterval.findUnique({
      where: { userId: user.id },
      select: { intervalName: true, displayStyle: true },
    })) ??
    (await prisma.staticCountdownInterval.create({
      data: {
        intervalName: DEFAULT_STATIC_COUNTDOWN_INTERVAL,
        displayStyle: DEFAULT_STATIC_COUNTDOWN_STYLE,
        userId: user.id,
      },
      select: { intervalName: true, displayStyle: true },
    }));

  // Older intervals that are no longer offered map to their closest match.
  return {
    intervalName: normalizeStaticCountdownInterval(settings.intervalName),
    displayStyle: normalizeStaticCountdownStyle(settings.displayStyle),
  };
});
