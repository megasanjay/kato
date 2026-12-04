// Each day has two wallpapers from the same theme: a landscape photo for wide
// screens and a portrait photo for phones. Days fetched before portrait
// wallpapers existed only have the landscape one, so lookups fall back to it.

export const WALLPAPER_ORIENTATIONS = ["landscape", "portrait"] as const;

export type WallpaperOrientation = (typeof WALLPAPER_ORIENTATIONS)[number];

/** Reads an orientation from a query value, defaulting to landscape. */
export const parseWallpaperOrientation = (
  value: unknown,
): WallpaperOrientation => (value === "portrait" ? "portrait" : "landscape");

/**
 * Picks the wallpaper in the wanted orientation from one day's wallpapers,
 * falling back to the landscape one (older days only have that).
 */
export const pickWallpaperOrientation = <T extends { orientation: string }>(
  wallpapers: T[],
  orientation: WallpaperOrientation,
): T | null =>
  wallpapers.find((wallpaper) => wallpaper.orientation === orientation) ??
  wallpapers.find((wallpaper) => wallpaper.orientation === "landscape") ??
  wallpapers[0] ??
  null;
