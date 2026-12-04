const SELECT = {
  intervalName: true,
  displayStyle: true,
  workStartHour: true,
  workEndHour: true,
} as const;

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;

  const settings =
    (await prisma.staticCountdownInterval.findUnique({
      where: { userId: user.id },
      select: SELECT,
    })) ??
    (await prisma.staticCountdownInterval.create({
      data: {
        intervalName: DEFAULT_STATIC_COUNTDOWN_INTERVAL,
        displayStyle: DEFAULT_STATIC_COUNTDOWN_STYLE,
        userId: user.id,
      },
      select: SELECT,
    }));

  return toStaticCountdownSettings(settings);
});
