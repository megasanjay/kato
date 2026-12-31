// The user proves who they are with a code from their authenticator app, so
// this only works for accounts with two-factor authentication enabled.
import { z } from "zod";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
// Lower than login's limit, because resets are rare even on a shared IP address.
const MAX_ATTEMPTS_PER_IP = 10;

const forgotPasswordSchema = z.object({
  username: z.string().min(1),
  code: z.string().trim(),
  newPassword: z.string().min(8).max(256),
});

// Every failure gets this same response, whether the user is missing, has no
// 2FA, is locked out or sent a wrong code, so this endpoint can't be used to
// discover which usernames exist.
const resetFailedError = () =>
  createError({
    statusCode: 401,
    statusMessage:
      "Unable to reset the password. Check the username and code, and make sure two-factor authentication is set up for this account. After several wrong codes, wait 15 minutes before trying again.",
  });

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (b) =>
    forgotPasswordSchema.safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing or invalid details",
    });
  }

  // Counted before the lookup, so unknown usernames use up attempts too.
  enforceRateLimit(
    `forgot-password:ip:${getClientIp(event)}`,
    MAX_ATTEMPTS_PER_IP,
    ATTEMPT_WINDOW_MS,
    "Too many password reset attempts. Try again in a few minutes.",
  );

  // Checked before the lookup, so the result says nothing about the account, and
  // before the code, which only works once.
  await rejectBreachedPassword(body.data.newPassword);

  const user = await prisma.user.findUnique({
    where: { username: body.data.username },
  });

  if (!user || !user.totpEnabled) {
    throw resetFailedError();
  }

  try {
    await verifyUserOtp(user, body.data.code);
  } catch (error) {
    // Anything else, e.g. a database failure, should still surface as a 500.
    if (isError(error)) throw resetFailedError();
    throw error;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashUserPassword(body.data.newPassword),
      // Signs out every device.
      sessionVersion: { increment: 1 },
    },
  });

  return { message: "Password updated" };
});
