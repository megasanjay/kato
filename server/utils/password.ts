// Password hashing with Argon2id. Named to avoid clashing with the
// hashPassword/verifyPassword helpers nuxt-auth-utils auto-imports.
import argon2 from "argon2";

export function hashUserPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyUserPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    // Malformed or non-argon2 hash.
    return false;
  }
}
