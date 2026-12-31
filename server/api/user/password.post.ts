// Only allowed once two-factor auth is set up. Requires the current password
// and a valid code.
import { z } from "zod";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(8).max(256),
  code: z.string().trim(),
});

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) =>
    changePasswordSchema.safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "New password must be at least 8 characters",
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  if (!user.totpEnabled) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Set up two-factor authentication before changing your password",
    });
  }

  if (!(await verifyUserPassword(user.password, body.data.currentPassword))) {
    throw createError({
      statusCode: 401,
      statusMessage: "Current password is incorrect",
    });
  }

  // Checked before the code, which only works once.
  await rejectBreachedPassword(body.data.newPassword);

  await verifyUserOtp(user, body.data.code);

  const { sessionVersion } = await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashUserPassword(body.data.newPassword),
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

  return { message: "Password updated" };
});
