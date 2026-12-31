// Sessions live entirely in the cookie, so this is the only place a revoked one
// (password changed, 2FA turned off, account deleted) gets rejected. It runs
// before every route, which means handlers can trust the session they read.
export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname;

  if (
    path.startsWith("/_nuxt/") ||
    path.startsWith("/__nuxt_error") ||
    path.startsWith("/favicon") ||
    path.startsWith("/site.webmanifest")
  ) {
    return;
  }

  const session = await getUserSession(event);

  if (!session.user) {
    return;
  }

  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { sessionVersion: true, admin: true },
  });

  if (!account || account.sessionVersion !== session.secure?.sessionVersion) {
    await clearUserSession(event);
    return;
  }

  const runtimeConfig = useRuntimeConfig(event);
  const sessionName = runtimeConfig.session.name || "nuxt-session";
  const activeSession = event.context.sessions?.[sessionName];

  if (!activeSession) {
    return;
  }

  activeSession.createdAt = Date.now();
  await setUserSession(event, {
    // The cookie's copy dates from login, so a changed role would not apply until
    // the session ended.
    user: { ...session.user, admin: account.admin },
    userSessionField: session.userSessionField ?? "",
  });
});
