// Turns off two-factor authentication. Requires the current password and a
// valid code so a hijacked session alone can't remove it.
import { z } from "zod";

const disableSchema = z.object({
  password: z.string().min(1).max(256),
  code: z.string().trim(),
});

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);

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
    where: { id: sessionUser.id },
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

  await prisma.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: false,
      totpSecret: null,
      totpPendingSecret: null,
      totpLastUsedStep: null,
      totpFailedAttempts: 0,
      totpLockedUntil: null,
    },
  });

  return { message: "Two-factor authentication disabled" };
});
