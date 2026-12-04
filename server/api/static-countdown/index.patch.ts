import { z } from "zod";

const schema = z
  .object({
    intervalName: z.enum(STATIC_COUNTDOWN_INTERVALS).optional(),
    displayStyle: z.enum(STATIC_COUNTDOWN_STYLES).optional(),
    // Sent together, since each one's valid range depends on the other.
    workStartHour: z.number().int().optional(),
    workEndHour: z.number().int().optional(),
  })
  .refine(
    (body) =>
      body.intervalName !== undefined ||
      body.displayStyle !== undefined ||
      body.workStartHour !== undefined,
    { message: "Nothing to update" },
  )
  .refine(
    (body) =>
      (body.workStartHour === undefined && body.workEndHour === undefined) ||
      isValidWorkHours(body.workStartHour, body.workEndHour),
    { message: "The workday has to end after it starts" },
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
      ...(body.workStartHour !== undefined && {
        workStartHour: body.workStartHour,
        workEndHour: body.workEndHour,
      }),
    },
    create: {
      userId: user.id,
      intervalName: body.intervalName ?? DEFAULT_STATIC_COUNTDOWN_INTERVAL,
      displayStyle: body.displayStyle ?? DEFAULT_STATIC_COUNTDOWN_STYLE,
      workStartHour: body.workStartHour ?? DEFAULT_WORK_HOURS.start,
      workEndHour: body.workEndHour ?? DEFAULT_WORK_HOURS.end,
    },
    select: {
      intervalName: true,
      displayStyle: true,
      workStartHour: true,
      workEndHour: true,
    },
  });

  return toStaticCountdownSettings(settings);
});
