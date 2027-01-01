export default defineEventHandler(async (event) => {
  await isAdmin(event);

  return prisma.affirmation.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: { id: true, date: true, affirmation: true },
  });
});
