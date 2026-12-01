// Serves /sitemap.xml listing Kato's public pages.
export default defineEventHandler((event) => {
  const { siteUrl } = useRuntimeConfig(event).public;

  const urls = SITEMAP_PATHS.map(
    ({ path, priority }) =>
      `  <url>\n    <loc>${siteUrl}${path === "/" ? "/" : path}</loc>\n    <priority>${priority.toFixed(1)}</priority>\n  </url>`,
  ).join("\n");

  setHeader(event, "Content-Type", "application/xml; charset=utf-8");
  setHeader(event, "Cache-Control", "public, max-age=3600");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
});
