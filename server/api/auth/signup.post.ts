// Auth endpoint that registers a new user account.
import { z } from "zod";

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

  // Hash before taking the lock so the slow Argon2 step doesn't hold it.
  const hashedPassword = await hashUserPassword(password);

  try {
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
