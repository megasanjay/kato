// Shared SEO constants used by page meta, robots.txt and sitemap.xml.

export const SITE_NAME = "Kato";

export const SITE_DESCRIPTION =
  "Kato is a calm, free new tab page with a calming wallpaper, a clock, todos, habits, notes, a Pomodoro timer, countdowns and your RSS feeds.";

/** Public pages worth listing in the sitemap. */
export const SITEMAP_PATHS: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/about", priority: 0.8 },
  { path: "/signup", priority: 0.5 },
  { path: "/login", priority: 0.3 },
  { path: "/privacy", priority: 0.2 },
  { path: "/terms", priority: 0.2 },
];

/** Private or account-only paths that crawlers should skip. */
export const ROBOTS_DISALLOW = [
  "/api/",
  "/admin",
  "/settings",
  "/profile",
  "/forgot-password",
];
