// Two-factor codes aren't needed to log in; they protect password changes and
// resets instead.
import { z } from "zod";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_USERNAME = 10;
// Higher, because people in one household or office can share an IP address.
const MAX_ATTEMPTS_PER_IP = 30;
const LOCKED_MESSAGE = "Too many login attempts. Try again in a few minutes.";

const loginSchema = z.object({
  // Usernames become rate limit keys, so cap how much memory one can take.
  username: z.string().max(256),
  password: z.string().min(8).max(256),
});

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event);

  if ("user" in session) {
    return { success: true };
  }

  const body = await readValidatedBody(event, (b) => loginSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing login credentials",
    });
  }

  const ipKey = `login:ip:${getClientIp(event)}`;
  const usernameKey = `login:username:${body.data.username}`;

  // Counted before the password check so parallel requests can't all get in
  // under the limit. Unknown usernames count too, so a lockout doesn't reveal
  // which accounts exist.
  enforceRateLimit(
    ipKey,
    MAX_ATTEMPTS_PER_IP,
    ATTEMPT_WINDOW_MS,
    LOCKED_MESSAGE,
  );
  enforceRateLimit(
    usernameKey,
    MAX_ATTEMPTS_PER_USERNAME,
    ATTEMPT_WINDOW_MS,
    LOCKED_MESSAGE,
  );

  const user = await prisma.user.findUnique({
    where: {
      username: body.data.username,
    },
  });

  // Runs for unknown usernames too, so they take as long to reject.
  const passwordMatches = await verifyUserPassword(
    user?.password,
    body.data.password,
  );

  if (!user || !passwordMatches) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid username or password",
    });
  }

  clearRateLimit(usernameKey);
  // Only this attempt is taken back. Clearing the count would let an attacker
  // reset it by logging in to an account of their own.
  refundRateLimit(ipKey);

  const userData = {
    id: user.id,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    admin: user.admin,
  };

  // Start from a new session ID, so nothing from the anonymous session carries
  // over into the signed-in one.
  await clearUserSession(event);
  await setUserSession(event, {
    loggedInAt: new Date(),
    user: userData,
    secure: { sessionVersion: user.sessionVersion },
    userSessionField: "",
  });

  return { success: true };
});
