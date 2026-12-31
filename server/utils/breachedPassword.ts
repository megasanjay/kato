// Looks passwords up in Have I Been Pwned's list of leaked passwords, which
// also covers the common ones. Only the first 5 characters of the password's
// SHA-1 hash are sent, and the matching is done here.
import { createHash } from "node:crypto";

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 3000;

async function isBreachedPassword(password: string): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const suffix = hash.slice(5);

  const response = await fetch(`${RANGE_URL}${hash.slice(0, 5)}`, {
    // Pads the response so its size doesn't hint at which prefix was requested.
    headers: { "Add-Padding": "true" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Pwned Passwords responded with ${response.status}`);
  }

  // Each line is "SUFFIX:COUNT". Padding lines have a count of 0.
  return (await response.text()).split("\n").some((line) => {
    const [lineSuffix, count] = line.trim().split(":");
    return lineSuffix === suffix && Number(count) > 0;
  });
}

/**
 * Throws 400 if a new password is in a known data breach. Lets the password
 * through if the lookup fails, so an outage there doesn't block signups.
 */
export async function rejectBreachedPassword(password: string): Promise<void> {
  let breached = false;

  try {
    breached = await isBreachedPassword(password);
  } catch (error) {
    console.warn("Skipped the breached password check:", error);
  }

  if (breached) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "This password has appeared in a data breach, so it's easy to guess. Choose a different one.",
    });
  }
}
