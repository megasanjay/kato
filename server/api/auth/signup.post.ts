import { z } from "zod";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 20;
const CREATED_WINDOW_MS = 24 * 60 * 60 * 1000;
// Leaves room for a household or office that shares one IP address.
const MAX_CREATED_PER_IP = 10;

const signupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[A-Za-z0-9_.-]+$/),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).optional(),
  // Upper bound keeps Argon2 hashing cheap enough to not be a DoS vector.
  password: z.string().min(8).max(256),
});

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event);

  if ("user" in session) {
    throw createError({
      statusCode: 400,
      statusMessage: "You are already signed in",
    });
  }

  const body = await readValidatedBody(event, (b) => signupSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Missing or invalid signup details. Usernames must be 3-32 characters (letters, numbers, _ . -) and passwords 8-256 characters.",
    });
  }

  const { username, firstName, lastName, password } = body.data;

  if (isReservedUsername(username)) {
    throw createError({
      statusCode: 400,
      statusMessage: "That username isn't available",
    });
  }

  const ip = getClientIp(event);
  const createdKey = `signup:created:${ip}`;

  // Counts failures too, which caps Argon2 work and username probing.
  enforceRateLimit(
    `signup:attempt:${ip}`,
    MAX_ATTEMPTS_PER_IP,
    ATTEMPT_WINDOW_MS,
    "Too many signup attempts. Try again in a few minutes.",
  );

  await rejectBreachedPassword(password);

  // Counted before the account exists so parallel requests can't all get in
  // under the limit, then refunded below if the signup fails.
  enforceRateLimit(
    createdKey,
    MAX_CREATED_PER_IP,
    CREATED_WINDOW_MS,
    "Too many accounts created from your network. Try again later.",
  );

  try {
    // Hash before taking the lock so the slow Argon2 step doesn't hold it.
    const hashedPassword = await hashUserPassword(password);

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(lower(${username})))`;

      // Reject usernames that differ only by case to prevent lookalike accounts.
      const existingUser = await tx.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: { id: true },
      });

      if (existingUser) {
        throw createError({
          statusCode: 409,
          statusMessage: "User already exists",
        });
      }

      await tx.user.create({
        data: {
          username,
          firstName,
          lastName: lastName ?? "",
          password: hashedPassword,
        },
      });
    });
  } catch (error) {
    refundRateLimit(createdKey);

    // Concurrent signup with the same username hit the unique constraint.
    if ((error as { code?: string }).code === "P2002") {
      throw createError({
        statusCode: 409,
        statusMessage: "User already exists",
      });
    }
    throw error;
  }

  return { message: "User created successfully" };
});
