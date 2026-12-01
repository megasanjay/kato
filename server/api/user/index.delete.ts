// Permanently deletes the current user's account and everything they own
// (todos, notes, habits, countdowns, RSS subscriptions and preferences, all of
// which cascade from User). Requires the password, plus a code when two-factor
// auth is on, so a hijacked session alone can't delete the account.
import { z } from "zod";

const deleteSchema = z.object({
  password: z.string().min(1).max(256),
  code: z.string().trim().optional(),
});

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) => deleteSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Password is required",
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

  if (user.totpEnabled) {
    await verifyUserOtp(user, body.data.code ?? "");
  }

  await prisma.user.delete({ where: { id: user.id } });

  await clearUserSession(event);

  return { message: "Account deleted" };
});
