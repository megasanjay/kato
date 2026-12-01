// Auth endpoint that validates credentials and creates a logged-in user session.
// Two-factor codes aren't needed to log in; they protect password changes and
// resets instead.
import { z } from "zod";

const loginSchema = z.object({
  username: z.string(),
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

  // Get the user from the database
  const user = await prisma.user.findUnique({
    where: {
      username: body.data.username,
    },
  });

  if (!user || !(await verifyUserPassword(user.password, body.data.password))) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid username or password",
    });
  }

  // Create a new session for the user
  const userData = {
    id: user.id,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    admin: user.admin,
  };

  await setUserSession(event, {
    loggedInAt: new Date(),
    user: userData,
    userSessionField: "",
  });

  return { success: true };
});
