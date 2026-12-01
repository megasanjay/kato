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

export const normalizeStaticCountdownStyle = (
  value: string | null | undefined,
): StaticCountdownStyle =>
  value === "bar" ? "bar" : DEFAULT_STATIC_COUNTDOWN_STYLE;
