// Starts two-factor setup: creates a pending TOTP secret and returns it as a
// QR code for the user to scan. 2FA isn't enabled until /verify confirms a code.
// Requires the current password so a hijacked session alone can't enable 2FA
// with someone else's authenticator and lock the owner out of password changes.
import QRCode from "qrcode";
import { z } from "zod";

const setupSchema = z.object({
  password: z.string().min(1).max(256),
});

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) => setupSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Password is required",
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, username: true, password: true, totpEnabled: true },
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

  await confirmCurrentPassword(user, body.data.password);

  const secret = generateTotpSecret();
  const otpAuthUri = buildOtpAuthUri(user.username, secret);

  await prisma.user.update({
    where: { id: user.id },
    data: { totpPendingSecret: secret },
  });

  const qrCode = await QRCode.toDataURL(otpAuthUri, { margin: 1, width: 240 });

  // otpAuthUri lets a phone hand the secret straight to an authenticator app.
  return { qrCode, secret, otpAuthUri };
});
