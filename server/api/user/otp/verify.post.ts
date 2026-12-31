// Finishes two-factor setup: checks a code from the authenticator app against
// the pending secret, proving it was stored correctly, then enables 2FA.
import { z } from "zod";

const verifySchema = z.object({
  code: z.string().trim(),
});

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) => verifySchema.safeParse(b));

  if (!body.success) {
    throw createError({ statusCode: 400, statusMessage: "Code is required" });
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      totpEnabled: true,
      totpPendingSecret: true,
      totpLockedUntil: true,
    },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  if (user.totpEnabled) {
    throw createError({
      statusCode: 400,
      statusMessage: "Two-factor authentication is already enabled",
    });
  }

  if (!user.totpPendingSecret) {
    throw createError({
      statusCode: 400,
      statusMessage: "Start two-factor setup first",
    });
  }

  assertTotpNotLocked(user);

  const step = matchTotpStep(user.totpPendingSecret, body.data.code);

  if (step === null) {
    await recordTotpFailure(user.id);

    throw createError({
      statusCode: 401,
      statusMessage: "That code didn't match. Check your app and try again.",
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: true,
      totpSecret: user.totpPendingSecret,
      totpPendingSecret: null,
      totpLastUsedStep: step,
      totpFailedAttempts: 0,
      totpLockedUntil: null,
    },
  });

  return { message: "Two-factor authentication enabled" };
});
