// Turns off two-factor authentication. Requires the current password and a
// valid code so a hijacked session alone can't remove it.
import { z } from "zod";

const disableSchema = z.object({
  password: z.string().min(1).max(256),
  code: z.string().trim(),
});

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) =>
    disableSchema.safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Password and code are required",
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  if (!(await verifyUserPassword(user.password, body.data.password))) {
    throw createError({
      statusCode: 401,
      statusMessage: "Password is incorrect",
    });
  }

  await verifyUserOtp(user, body.data.code);

  const { sessionVersion } = await prisma.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: false,
      totpSecret: null,
      totpPendingSecret: null,
      totpLastUsedStep: null,
      totpFailedAttempts: 0,
      totpLockedUntil: null,
      sessionVersion: { increment: 1 },
    },
    select: { sessionVersion: true },
  });

  // Keeps this device signed in; every other session is now out of date.
  await setUserSession(event, {
    user: session.user,
    userSessionField: session.userSessionField ?? "",
    secure: { sessionVersion },
  });

  return { message: "Two-factor authentication disabled" };
});
