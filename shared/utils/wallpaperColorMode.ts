// Decides which color mode Kato should use while a wallpaper is shown, by
// sampling its blurhash in the areas where the home page renders content.
// Bright wallpapers get light mode (dark text); dark wallpapers get dark mode
// (white text).
import { decode } from "blurhash";

export type WallpaperColorMode = "light" | "dark";

export const WALLPAPER_COLOR_MODES = ["light", "dark"] as const;

// Resolution the blurhash is decoded at. Blurhash only encodes low-frequency
// detail, so a tiny grid captures everything it knows about the image.
const SAMPLE_WIDTH = 48;
const SAMPLE_HEIGHT = 27;

// Areas of the home page grid (app/pages/index.vue, 12x12) where text and
// widgets sit, as fractions of the viewport. The clock is the most prominent
// element and sits outside the dark vignette, so it carries the most weight.
const REGIONS = [
  { x0: 2 / 12, x1: 10 / 12, y0: 1 / 12, y1: 5 / 12, weight: 2 }, // clock + date
  { x0: 1 / 12, x1: 6 / 12, y0: 6 / 12, y1: 11 / 12, weight: 1 }, // tabs
  { x0: 7 / 12, x1: 11 / 12, y0: 6 / 12, y1: 11 / 12, weight: 1 }, // countdown + buttons
];

// Relative luminance (0-1) above which light mode (dark text) reads better.
// The pure contrast crossover is ~0.18, but white text in dark mode also gets a
// vignette and text shadow, so we only switch to light mode on clearly bright images.
const LIGHT_MODE_THRESHOLD = 0.42;

const srgbToLinear = (channel: number) => {
  const c = channel / 255;

  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (r: number, g: number, b: number) =>
  0.2126 * srgbToLinear(r) +
  0.7152 * srgbToLinear(g) +
  0.0722 * srgbToLinear(b);

/**
 * Weighted average luminance (0-1) of the UI regions of a wallpaper,
 * or null if the blurhash is missing or invalid.
 */
export const getWallpaperLuminance = (blurhash: string | null | undefined) => {
  if (!blurhash) return null;

  let pixels: Uint8ClampedArray;
  try {
    pixels = decode(blurhash, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  } catch {
    return null;
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const region of REGIONS) {
    const xStart = Math.floor(region.x0 * SAMPLE_WIDTH);
    const xEnd = Math.ceil(region.x1 * SAMPLE_WIDTH);
    const yStart = Math.floor(region.y0 * SAMPLE_HEIGHT);
    const yEnd = Math.ceil(region.y1 * SAMPLE_HEIGHT);

    let sum = 0;
    let count = 0;
    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const i = (y * SAMPLE_WIDTH + x) * 4;
        sum += relativeLuminance(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
        count++;
      }
    }

    if (count > 0) {
      weightedSum += (sum / count) * region.weight;
      totalWeight += region.weight;
    }
  }

  return totalWeight > 0 ? weightedSum / totalWeight : null;
};

/** Picks the color mode for a wallpaper; defaults to "dark" when unknown. */
export const getWallpaperColorMode = (
  blurhash: string | null | undefined,
): WallpaperColorMode => {
  const luminance = getWallpaperLuminance(blurhash);

  return luminance !== null && luminance > LIGHT_MODE_THRESHOLD
    ? "light"
    : "dark";
};

/** Returns a stored color mode if valid, otherwise computes one from the blurhash. */
export const resolveWallpaperColorMode = (
  stored: string | null | undefined,
  blurhash: string | null | undefined,
): WallpaperColorMode =>
  stored === "light" || stored === "dark"
    ? stored
    : getWallpaperColorMode(blurhash);
