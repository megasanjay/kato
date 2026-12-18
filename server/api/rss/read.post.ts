import { z } from "zod";

const schema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
});

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const { ids } = await readValidatedBody(event, schema.parse);

  // Only items from the user's own feeds. An id that was trimmed since the
  // page loaded is skipped rather than failing the whole request.
  const items = await prisma.rssFeedItem.findMany({
    where: {
      id: { in: ids },
      feed: { userRssFeeds: { some: { userId: user.id } } },
    },
    select: { id: true },
  });

  await prisma.rssFeedItemRead.createMany({
    data: items.map((item) => ({ userId: user.id, itemId: item.id })),
    skipDuplicates: true,
  });

  return { success: true };
});
