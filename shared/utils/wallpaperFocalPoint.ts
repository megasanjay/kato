// Screens wider than the photo trim its top and bottom. The focal point picks
// which part survives that trim. It has no effect on narrower windows, which
// show the photo's full height and trim its sides instead.

/** Keeps the middle of the photo, like plain `object-cover`. */
export const DEFAULT_WALLPAPER_FOCAL_Y = 50;

/** CSS `object-position` for a vertical focal point (0 = top, 100 = bottom). */
export const wallpaperObjectPosition = (
  focalY: number | null | undefined,
): string => `50% ${focalY ?? DEFAULT_WALLPAPER_FOCAL_Y}%`;
