// Starts two-factor setup: creates a pending TOTP secret and returns it as a
// QR code for the user to scan. 2FA isn't enabled until /verify confirms a code.
import QRCode from "qrcode";

export default defineEventHandler(async (event) => {
  const { user: sessionUser } = await requireUserSession(event);

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, username: true, totpEnabled: true },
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
