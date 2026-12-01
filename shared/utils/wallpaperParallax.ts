// Decides whether a wallpaper should use the depth parallax effect. The depth
// model needs real layers (ground, trees, ridgelines) to work with. On photos
// with no ground in view, like nebulae and galaxies, it invents a blob-shaped
// depth and the parallax warps the photo, so those are shown flat.

// Themes whose photos are almost always pure space.
const FLAT_THEMES = new Set(["galaxy", "astronomy"]);

// Unsplash tags that mean there is nothing near the camera.
const FLAT_TAGS = [
  "nebula",
  "galaxy",
  "outer space",
  "universe",
  "cosmos",
  "planet",
  "solar system",
  // Also on milky-way landscapes, but GROUND_TAGS are checked first.
  "star",
  "night sky",
  "milky way",
  "aerial view",
  "drone view",
  "abstract",
  "texture",
  "pattern",
];

// Tags that mean there is ground in frame, which gives the effect real layers.
// A milky way over mountains is tagged "galaxy" too and looks good moving.
const GROUND_TAGS = [
  "mountain",
  "landscape",
  "tree",
  "forest",
  "lake",
  "desert",
  "rock",
  "hill",
  "silhouette",
  "camping",
  "field",
  "beach",
  "city",
  "street",
  "building",
  "architecture",
  "bridge",
];

// Whole-word match that allows plurals: "trees" matches "tree", but
// "starfield" does not match "field". Multi-word entries match as phrases.
const hasTag = (tags: string[], words: string[]) =>
  tags.some((tag) => {
    const tokens = tag.split(/\s+/);

    return words.some((word) =>
      word.includes(" ")
        ? tag.includes(word)
        : tokens.some((token) => token === word || token === `${word}s`),
    );
  });

/** Best guess from the theme and (when known) the photo's Unsplash tags. */
export const getWallpaperParallax = (
  theme: string,
  tags: string[] = [],
): boolean => {
  const normalized = tags.map((tag) => tag.toLowerCase());

  if (hasTag(normalized, GROUND_TAGS)) return true;
  if (hasTag(normalized, FLAT_TAGS)) return false;

  return !FLAT_THEMES.has(theme);
};

/** Stored choice (set at fetch time or by an admin), else a theme-based guess. */
export const resolveWallpaperParallax = (
  parallax: boolean | null | undefined,
  theme: string,
): boolean => parallax ?? getWallpaperParallax(theme);
