import { z } from "zod";

const schema = z
  .object({
    intervalName: z.enum(STATIC_COUNTDOWN_INTERVALS).optional(),
    displayStyle: z.enum(STATIC_COUNTDOWN_STYLES).optional(),
  })
  .refine(
    (body) =>
      body.intervalName !== undefined || body.displayStyle !== undefined,
    { message: "Nothing to update" },
  );

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;

  const body = await readValidatedBody(event, schema.parse);

  const settings = await prisma.staticCountdownInterval.upsert({
    where: { userId: user.id },
    // strictUndefinedChecks rejects explicit `undefined`, so only include
    // the fields that were sent.
    update: {
      ...(body.intervalName && { intervalName: body.intervalName }),
      ...(body.displayStyle && { displayStyle: body.displayStyle }),
    },
    create: {
      userId: user.id,
      intervalName: body.intervalName ?? DEFAULT_STATIC_COUNTDOWN_INTERVAL,
      displayStyle: body.displayStyle ?? DEFAULT_STATIC_COUNTDOWN_STYLE,
    },
    select: { intervalName: true, displayStyle: true },
  });

  return {
    intervalName: normalizeStaticCountdownInterval(settings.intervalName),
    displayStyle: normalizeStaticCountdownStyle(settings.displayStyle),
  };
});
