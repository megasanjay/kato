// In-memory fixed-window rate limiter. Counts live in this server process, so
// they reset on restart and aren't shared between instances: fine for the
// single container this app runs as.

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

const pruneExpired = (now: number) => {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
};

/**
 * Counts one hit against `key` and throws 429 once `limit` hits have been made
 * within `windowMs`. `message` is the error text shown to the user.
 */
export const enforceRateLimit = (
  key: string,
  limit: number,
  windowMs: number,
  message = "Too many requests",
) => {
  const now = Date.now();

  if (windows.size > 10_000) pruneExpired(now);

  let window = windows.get(key);

  if (!window || window.resetAt <= now) {
    window = { count: 0, resetAt: now + windowMs };
    windows.set(key, window);
  }

  if (window.count >= limit) {
    throw createError({
      statusCode: 429,
      statusMessage: message,
      data: { retryAfterSeconds: Math.ceil((window.resetAt - now) / 1000) },
    });
  }

  window.count += 1;
};

/** Takes back one hit, for attempts that turn out not to count. */
export const refundRateLimit = (key: string) => {
  const window = windows.get(key);

  if (window && window.count > 0) window.count -= 1;
};

/** Forgets every hit against `key`. */
export const clearRateLimit = (key: string) => {
  windows.delete(key);
};
