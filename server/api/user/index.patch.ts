// User endpoint that updates the current user's name and refreshes the session
// so the new name shows up immediately.
import { z } from "zod";

const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).default(""),
});

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) =>
    updateProfileSchema.safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "First name is required",
    });
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      firstName: body.data.firstName,
      lastName: body.data.lastName,
    },
    select: { firstName: true, lastName: true },
  });

  await setUserSession(event, {
    user: { ...session.user, ...updated },
    userSessionField: session.userSessionField ?? "",
  });

  return updated;
});
