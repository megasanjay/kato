// The user proves who they are with a code from their authenticator app, so
// this only works for accounts with two-factor authentication enabled.
import { z } from "zod";

const forgotPasswordSchema = z.object({
  username: z.string().min(1),
  code: z.string().trim(),
  newPassword: z.string().min(8).max(256),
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

  const user = await prisma.user.findUnique({
    where: { username: body.data.username },
  });

  // Same message whether the user is missing or has no 2FA, so this endpoint
  // can't be used to discover which usernames exist.
  if (!user || !user.totpEnabled) {
    throw createError({
      statusCode: 401,
      statusMessage:
        "Unable to reset the password. Check the username and code, or make sure two-factor authentication is set up for this account.",
    });
  }

  await verifyUserOtp(user, body.data.code);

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
