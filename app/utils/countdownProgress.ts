// Works out how far through a calendar period "now" is, measured against the
// real length of that period (DST days, 28-31 day months, leap years).
import dayjs from "dayjs";
import type { Dayjs, OpUnitType } from "dayjs";

export type CountdownProgress = {
  /** Short name of the period, e.g. "Today" or "November". */
  title: string;
  /** When the period began, in ms. */
  startedAt: number;
  /** 0-1 share of the period that has elapsed. */
  fraction: number;
  /** One dot per unit in the period (minutes of an hour, days of a month...). */
  dotCount: number;
  /** Dots fully elapsed. */
  filled: number;
  /** Dot currently in progress, or null when the period isn't running. */
  current: number | null;
  /** Human-readable status, e.g. "9h 12m left". */
  detail: string;
  /** False outside working hours for the workday interval. */
  active: boolean;
};

export const formatDuration = (ms: number) => {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes > 0) return `${minutes}m`;

  return `${Math.max(0, Math.ceil(ms / 1000))}s`;
};

const span = (
  title: string,
  now: Dayjs,
  start: Dayjs,
  end: Dayjs,
  dotUnit: OpUnitType,
): CountdownProgress => {
  const total = end.diff(start);
  const elapsed = Math.min(Math.max(now.diff(start), 0), total);
  const dotCount = end.diff(start, dotUnit);
  const filled = Math.min(now.diff(start, dotUnit), dotCount - 1);

  return {
    title,
    startedAt: start.valueOf(),
    fraction: total > 0 ? elapsed / total : 0,
    dotCount,
    filled,
    current: filled,
    detail: `${formatDuration(end.diff(now))} left`,
    active: true,
  };
};

/** "9 AM", "12 PM", or "12 AM" for both 0 and 24 (midnight). */
export const formatHour = (hour: number) =>
  dayjs()
    .hour(hour % 24)
    .format("h A");

const isWeekday = (date: Dayjs) => date.day() >= 1 && date.day() <= 5;

// Sets the wall-clock hour, so DST days still start work at the same time.
// Hour 24 is the following midnight.
const atHour = (day: Dayjs, hour: number) =>
  hour === 24
    ? day.startOf("day").add(1, "day")
    : day.startOf("day").hour(hour);

const workday = (now: Dayjs, hours: WorkHours): CountdownProgress => {
  const start = atHour(now, hours.start);
  const end = atHour(now, hours.end);

  if (isWeekday(now) && !now.isBefore(start) && now.isBefore(end)) {
    return span("Workday", now, start, end, "hour");
  }

  // Off the clock: count down from the end of the last workday to the start
  // of the next one (overnight, or across the weekend).
  let next =
    isWeekday(now) && now.isBefore(start) ? start : start.add(1, "day");

  while (!isWeekday(next)) {
    next = next.add(1, "day");
  }

  let previous =
    isWeekday(now) && !now.isBefore(end) ? end : end.subtract(1, "day");

  while (!isWeekday(previous)) {
    previous = previous.subtract(1, "day");
  }

  const startsToday = next.isSame(now, "day");
  const startsTomorrow = next.isSame(now.add(1, "day"), "day");
  const when = startsToday
    ? next.format("h A")
    : startsTomorrow
      ? `tomorrow ${next.format("h A")}`
      : next.format("ddd h A");
  // More than a regular overnight break means a weekend is in between.
  const isWeekend = next.diff(previous, "hour") > 24;

  return {
    ...span(
      isWeekend ? "Weekend" : "Off the clock",
      now,
      previous,
      next,
      "hour",
    ),
    detail: `Back ${when} · ${formatDuration(next.diff(now))} left`,
  };
};

export const getCountdownProgress = (
  interval: StaticCountdownInterval,
  now: Dayjs,
  workHours: WorkHours = DEFAULT_WORK_HOURS,
): CountdownProgress => {
  switch (interval) {
    case "hour": {
      const start = now.startOf("hour");

      return span("This hour", now, start, start.add(1, "hour"), "minute");
    }
    case "day": {
      const start = now.startOf("day");

      return span("Today", now, start, start.add(1, "day"), "hour");
    }
    case "workday":
      return workday(now, workHours);
    case "week": {
      // Weeks start on Monday regardless of locale.
      const start = now.startOf("day").subtract((now.day() + 6) % 7, "day");

      return span("This week", now, start, start.add(1, "week"), "day");
    }
    case "month": {
      const start = now.startOf("month");

      return span(now.format("MMMM"), now, start, start.add(1, "month"), "day");
    }
    case "year": {
      const start = now.startOf("year");

      return span(now.format("YYYY"), now, start, start.add(1, "year"), "day");
    }
  }
};
