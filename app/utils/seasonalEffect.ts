export type SeasonalEffect = "snow" | "petals" | "fireflies" | "leaves";

// Keyed by month, counting from 0. Northern hemisphere seasons. The gaps are
// deliberate, so each effect still feels like an occasion when it arrives.
const EFFECT_BY_MONTH: Partial<Record<number, SeasonalEffect>> = {
  2: "petals",
  3: "petals",
  5: "fireflies",
  6: "fireflies",
  9: "leaves",
  10: "leaves",
  11: "snow",
};

/** The wallpaper effect for a month (0-11), or null in months without one. */
export const seasonalEffectForMonth = (month: number): SeasonalEffect | null =>
  EFFECT_BY_MONTH[month] ?? null;
