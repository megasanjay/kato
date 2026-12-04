// Shared definitions for the always-on countdown widget on the home page.

export const STATIC_COUNTDOWN_INTERVALS = [
  "hour",
  "day",
  "workday",
  "week",
  "month",
  "year",
] as const;

export type StaticCountdownInterval =
  (typeof STATIC_COUNTDOWN_INTERVALS)[number];

export const STATIC_COUNTDOWN_STYLES = ["dots", "bar"] as const;

export type StaticCountdownStyle = (typeof STATIC_COUNTDOWN_STYLES)[number];

export const DEFAULT_STATIC_COUNTDOWN_INTERVAL: StaticCountdownInterval = "day";
export const DEFAULT_STATIC_COUNTDOWN_STYLE: StaticCountdownStyle = "dots";

/** Hours of the day the workday interval runs, on weekdays. `end` may be 24 (midnight). */
export type WorkHours = { start: number; end: number };

export const DEFAULT_WORK_HOURS: WorkHours = { start: 9, end: 17 };

/** True for whole hours with 0 <= start < end <= 24. */
export const isValidWorkHours = (start: unknown, end: unknown): boolean =>
  Number.isInteger(start) &&
  Number.isInteger(end) &&
  (start as number) >= 0 &&
  (end as number) <= 24 &&
  (start as number) < (end as number);

export const normalizeWorkHours = (
  start: number | null | undefined,
  end: number | null | undefined,
): WorkHours =>
  isValidWorkHours(start, end)
    ? { start: start as number, end: end as number }
    : DEFAULT_WORK_HOURS;

// Intervals that were offered before and may still be saved for some users.
const LEGACY_INTERVALS: Record<string, StaticCountdownInterval> = {
  minute: "hour",
  "day-minute": "day",
  quarter: "month",
  "year-month": "year",
};

export const normalizeStaticCountdownInterval = (
  value: string | null | undefined,
): StaticCountdownInterval => {
  if (!value) return DEFAULT_STATIC_COUNTDOWN_INTERVAL;
  if ((STATIC_COUNTDOWN_INTERVALS as readonly string[]).includes(value)) {
    return value as StaticCountdownInterval;
  }

  return LEGACY_INTERVALS[value] ?? DEFAULT_STATIC_COUNTDOWN_INTERVAL;
};

export type StaticCountdownSettings = {
  intervalName: StaticCountdownInterval;
  displayStyle: StaticCountdownStyle;
  workStartHour: number;
  workEndHour: number;
};

/** Cleans a stored row for the API, so the client never sees an unknown value. */
export const toStaticCountdownSettings = (row: {
  intervalName: string;
  displayStyle: string;
  workStartHour: number;
  workEndHour: number;
}): StaticCountdownSettings => {
  const hours = normalizeWorkHours(row.workStartHour, row.workEndHour);

  return {
    // Older intervals that are no longer offered map to their closest match.
    intervalName: normalizeStaticCountdownInterval(row.intervalName),
    displayStyle: normalizeStaticCountdownStyle(row.displayStyle),
    workStartHour: hours.start,
    workEndHour: hours.end,
  };
};

export const normalizeStaticCountdownStyle = (
  value: string | null | undefined,
): StaticCountdownStyle =>
  value === "bar" ? "bar" : DEFAULT_STATIC_COUNTDOWN_STYLE;
