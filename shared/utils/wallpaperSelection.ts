import type { WallpaperOrientation } from "./wallpaperOrientation";

// Enough pixels to fill a 3440×1440 ultrawide without upscaling.
const MIN_WIDTH = 3440;
const MIN_HEIGHT = 1440;

// Just under 3:2, since many cameras' 3:2 photos come out a few pixels short.
const MIN_RATIO = 1.48;
// Wider panoramas lose most of their width in a split-screen window.
const MAX_RATIO = 21 / 9;

type PhotoSize = { width: number; height: number };

// 1 when the photo meets every limit above, lower the further it misses them.
const landscapeFit = ({ width, height }: PhotoSize) => {
  const ratio = width / height;
  const shape = Math.min(1, ratio / MIN_RATIO, MAX_RATIO / ratio);
  const resolution = Math.min(1, width / MIN_WIDTH, height / MIN_HEIGHT);

  return shape * resolution;
};

// Rounded so near-identical shapes tie and keep their search order.
const roundedRatio = ({ width, height }: PhotoSize) =>
  Math.round((width / height) * 10) / 10;

/**
 * Orders Unsplash results best first. Landscape photos that are large and wide
 * enough for ultrawide screens lead, widest first; the rest follow as fallbacks
 * so a day is never left empty. Portrait results keep their search order.
 */
export const rankWallpaperPhotos = <T extends PhotoSize>(
  photos: T[],
  orientation: WallpaperOrientation,
): T[] => {
  if (orientation !== "landscape") return photos;

  return [...photos].sort(
    (a, b) =>
      landscapeFit(b) - landscapeFit(a) || roundedRatio(b) - roundedRatio(a),
  );
};
