import type { Dayjs } from "dayjs";

export type SeasonalEffect = "snow" | "fireflies" | "leaves";

// Keyed by month, counting from 0. Northern hemisphere seasons. The gaps are
// deliberate, so each effect still feels like an occasion when it arrives.
const EFFECT_BY_MONTH: Partial<Record<number, SeasonalEffect>> = {
  5: "fireflies",
  6: "fireflies",
  9: "leaves",
  10: "leaves",
  11: "snow",
};

// Fireflies look out of place in daylight. They stay past midnight, so they
// don't vanish on someone still up.
const FIREFLIES_START_HOUR = 19;
const FIREFLIES_END_HOUR = 5;

/** The wallpaper effect to show at a given time, or null when there is none. */
export const seasonalEffectAt = (time: Dayjs): SeasonalEffect | null => {
  const effect = EFFECT_BY_MONTH[time.month()] ?? null;
  const isDaytime =
    time.hour() >= FIREFLIES_END_HOUR && time.hour() < FIREFLIES_START_HOUR;

  return effect === "fireflies" && isDaytime ? null : effect;
};
