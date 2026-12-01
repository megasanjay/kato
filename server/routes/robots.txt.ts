// Serves /robots.txt. Only the canonical host is crawlable, so preview
// deploys and localhost never end up in search results.
export default defineEventHandler((event) => {
  const { siteUrl } = useRuntimeConfig(event).public;
  const canonicalHost = new URL(siteUrl).host;
  const requestHost = getRequestURL(event).host;

  setHeader(event, "Content-Type", "text/plain; charset=utf-8");
  setHeader(event, "Cache-Control", "public, max-age=3600");

  if (requestHost !== canonicalHost) {
    return "User-agent: *\nDisallow: /\n";
  }

  return [
    "User-agent: *",
    "Allow: /",
    ...ROBOTS_DISALLOW.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    "",
  ].join("\n");
});
