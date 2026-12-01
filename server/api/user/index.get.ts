// User endpoint that returns the current authenticated user's profile.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      admin: true,
      totpEnabled: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!profile) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  return profile;
});
