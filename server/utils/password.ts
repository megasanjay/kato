// Password hashing with Argon2id. Named to avoid clashing with the
// hashPassword/verifyPassword helpers nuxt-auth-utils auto-imports.
import { randomBytes } from "node:crypto";
import argon2 from "argon2";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function hashUserPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

// Made at startup with the same settings as real hashes, so checking against it
// takes just as long.
const dummyHash = hashUserPassword(randomBytes(32).toString("hex"));

/**
 * Checks a password against a hash. Pass `undefined` when the user doesn't
 * exist: it returns false, but takes as long as a real check so response times
 * don't reveal which usernames exist.
 */
export async function verifyUserPassword(
  hash: string | undefined,
  password: string,
): Promise<boolean> {
  if (hash === undefined) {
    await argon2.verify(await dummyHash, password);
    return false;
  }

  try {
    return await argon2.verify(hash, password);
  } catch {
    // Malformed or non-argon2 hash.
    return false;
  }
}

/**
 * Confirms a signed-in user's current password. Throws a 401 when it's wrong
 * and a 429 after too many wrong attempts.
 */
export async function confirmCurrentPassword(
  user: { id: string; password: string },
  password: string,
  wrongPasswordMessage = "Password is incorrect",
) {
  // One key for every endpoint, so a hijacked session can't get extra guesses
  // by switching between them.
  const rateLimitKey = `confirm-password:user:${user.id}`;

  // Counted before the password check so parallel requests can't all get in
  // under the limit.
  enforceRateLimit(
    rateLimitKey,
    MAX_ATTEMPTS,
    ATTEMPT_WINDOW_MS,
    "Too many incorrect passwords. Try again in a few minutes.",
  );

  if (!(await verifyUserPassword(user.password, password))) {
    throw createError({
      statusCode: 401,
      statusMessage: wrongPasswordMessage,
    });
  }

  clearRateLimit(rateLimitKey);
}
