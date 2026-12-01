// URL guards for values that come from users or third-party feeds.

/**
 * Returns the URL if it is an absolute http(s) URL, otherwise undefined.
 * Use before rendering an untrusted URL as a link, so `javascript:` or
 * `data:` URLs from a feed can't run script when clicked.
 */
export function safeHttpUrl(
  raw: string | null | undefined,
): string | undefined {
  if (!raw) return undefined;

  try {
    const url = new URL(raw.trim());

    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Returns the path if it is a same-origin relative path ("/foo?bar"),
 * otherwise the fallback. Blocks open redirects such as "//evil.com",
 * "/\evil.com" and "javascript:..." in `?redirect=` query params.
 */
export function safeRedirectPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;

  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return fallback;
  }

  try {
    const base = "http://localhost";
    const url = new URL(raw, base);

    return url.origin === base
      ? `${url.pathname}${url.search}${url.hash}`
      : fallback;
  } catch {
    return fallback;
  }
}
