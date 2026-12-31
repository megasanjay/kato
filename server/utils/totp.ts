// Time-based one-time password (TOTP, RFC 6238) helpers for two-factor auth.
// Codes are 6 digits, HMAC-SHA1, 30 second steps - the defaults every
// authenticator app (Google Authenticator, 1Password, Authy, ...) supports.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ISSUER = "Kato";
const PERIOD_SECONDS = 30;
const DIGITS = 6;
// Accept the previous and next step too, to tolerate clock drift.
const DRIFT_STEPS = 1;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(input: string): Buffer {
  const cleaned = input.replace(/=+$/, "").toUpperCase();
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;

  for (const char of cleaned) {
    const index = BASE32_ALPHABET.indexOf(char);

    if (index === -1) {
      throw new Error("Invalid base32 character");
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

function hotp(secret: Buffer, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const digest = createHmac("sha1", secret).update(counterBuffer).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    (digest[offset + 1]! << 16) |
    (digest[offset + 2]! << 8) |
    digest[offset + 3]!;

  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

function currentStep(): number {
  return Math.floor(Date.now() / 1000 / PERIOD_SECONDS);
}

/** Generate a new random 160-bit secret, base32 encoded. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** Build the otpauth:// URI that authenticator apps read from a QR code. */
export function buildOtpAuthUri(username: string, secret: string): string {
  const label = encodeURIComponent(`${ISSUER}:${username}`);
  const params = new URLSearchParams({
    secret,
    issuer: ISSUER,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(PERIOD_SECONDS),
  });

  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Check a code against a secret. Returns the matching time step, or null.
 * Steps at or before `lastUsedStep` are rejected so a code can't be replayed.
 */
export function matchTotpStep(
  secret: string,
  code: string,
  lastUsedStep: number | null = null,
): number | null {
  if (!new RegExp(`^\\d{${DIGITS}}$`).test(code)) {
    return null;
  }

  const key = base32Decode(secret);
  const now = currentStep();
  const given = Buffer.from(code);

  for (let step = now - DRIFT_STEPS; step <= now + DRIFT_STEPS; step++) {
    if (lastUsedStep !== null && step <= lastUsedStep) {
      continue;
    }

    if (timingSafeEqual(Buffer.from(hotp(key, step)), given)) {
      return step;
    }
  }

  return null;
}

/** Throw a 429 while the user is locked out after repeated wrong codes. */
export function assertTotpNotLocked(user: { totpLockedUntil: Date | null }) {
  if (user.totpLockedUntil && user.totpLockedUntil > new Date()) {
    throw createError({
      statusCode: 429,
      statusMessage: "Too many incorrect codes. Try again in a few minutes.",
    });
  }
}

/** Count a wrong code, locking the user out once they reach the limit. */
export async function recordTotpFailure(userId: string) {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { totpFailedAttempts: { increment: 1 } },
    select: { totpFailedAttempts: true },
  });

  if (updated.totpFailedAttempts >= MAX_FAILED_ATTEMPTS) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        totpFailedAttempts: 0,
        totpLockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000),
      },
    });
  }
}

type OtpUser = {
  id: string;
  totpEnabled: boolean;
  totpSecret: string | null;
  totpLastUsedStep: number | null;
  totpLockedUntil: Date | null;
};

/**
 * Verify a user's two-factor code, recording the result. Throws a 401 for a
 * wrong code and a 429 while the account is locked after repeated failures.
 * On success the code's time step is stored so it can't be used again.
 */
export async function verifyUserOtp(user: OtpUser, code: string) {
  if (!user.totpEnabled || !user.totpSecret) {
    throw createError({
      statusCode: 400,
      statusMessage: "Two-factor authentication is not set up",
    });
  }

  assertTotpNotLocked(user);

  const step = matchTotpStep(user.totpSecret, code, user.totpLastUsedStep);

  if (step === null) {
    await recordTotpFailure(user.id);

    throw createError({
      statusCode: 401,
      statusMessage: "Invalid authentication code",
    });
  }

  // Only accept the step if no concurrent request has already used it.
  const { count } = await prisma.user.updateMany({
    where: {
      id: user.id,
      OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: step } }],
    },
    data: {
      totpLastUsedStep: step,
      totpFailedAttempts: 0,
      totpLockedUntil: null,
    },
  });

  if (count === 0) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid authentication code",
    });
  }
}
