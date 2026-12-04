// Scheduling helpers shared by the countdown API and the countdown tab, so the
// server can return countdowns in the same order the page displays them.

export type CountdownRecurrenceUnit = "day" | "week" | "month" | "year";

export interface SchedulableCountdown {
  title: string;
  targetDate: string | Date;
  recurring: boolean;
  recurrenceUnit: CountdownRecurrenceUnit | string | null;
  recurrenceValue: number | null;
}

export const addCountdownInterval = (
  source: Date,
  unit: CountdownRecurrenceUnit,
  amount: number,
) => {
  const next = new Date(source);

  if (unit === "day") {
    next.setDate(next.getDate() + amount);
  } else if (unit === "week") {
    next.setDate(next.getDate() + amount * 7);
  } else if (unit === "month") {
    next.setMonth(next.getMonth() + amount);
  } else {
    next.setFullYear(next.getFullYear() + amount);
  }

  return next;
};

export const getCountdownNextTarget = (
  countdown: SchedulableCountdown,
  referenceMs: number,
) => {
  const baseTarget = new Date(countdown.targetDate);

  if (
    !countdown.recurring ||
    !countdown.recurrenceUnit ||
    !countdown.recurrenceValue
  ) {
    return baseTarget;
  }

  let nextTargetAt = baseTarget;
  let guard = 0;

  while (nextTargetAt.getTime() <= referenceMs && guard < 1000) {
    nextTargetAt = addCountdownInterval(
      nextTargetAt,
      countdown.recurrenceUnit as CountdownRecurrenceUnit,
      countdown.recurrenceValue,
    );
    guard += 1;
  }

  return nextTargetAt;
};

/**
 * Display order: upcoming first (soonest next occurrence first), completed
 * last, ties broken by title.
 */
export const compareCountdowns = (
  left: { title: string; remainingMs: number; isComplete: boolean },
  right: { title: string; remainingMs: number; isComplete: boolean },
) => {
  if (left.isComplete !== right.isComplete) {
    return left.isComplete ? 1 : -1;
  }

  if (left.remainingMs !== right.remainingMs) {
    return left.remainingMs - right.remainingMs;
  }

  return left.title.localeCompare(right.title);
};

export const sortCountdowns = <T extends SchedulableCountdown>(
  countdowns: T[],
  referenceMs: number,
) =>
  countdowns
    .map((countdown) => {
      const remainingMs = Math.max(
        0,
        getCountdownNextTarget(countdown, referenceMs).getTime() - referenceMs,
      );

      return {
        countdown,
        title: countdown.title,
        remainingMs,
        isComplete: remainingMs <= 0,
      };
    })
    .sort(compareCountdowns)
    .map(({ countdown }) => countdown);
