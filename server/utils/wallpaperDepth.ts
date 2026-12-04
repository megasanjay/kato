// Builds the depth maps behind the home page wallpaper parallax. Inference runs
// on the CPU (img-auto-parallax's Node API, ~19 MB model), so call this only
// from scripts and admin actions, never while serving a page.
//
// No Nitro auto-imports in here: scripts/ imports this file directly.
import { generateDepthMap } from "img-auto-parallax/node";

// The model runs at 518 px on the long side, so a bigger source only adds
// download and decode time.
const SOURCE_WIDTH = 1280;

// Stored wallpaper URLs are Unsplash raw URLs with `auto=format`, which may
// negotiate WebP/AVIF. The depth model only decodes JPEG and PNG.
const toModelSourceUrl = (wallpaperUrl: string) => {
  const url = new URL(wallpaperUrl);

  url.searchParams.delete("auto");
  url.searchParams.set("fm", "jpg");
  url.searchParams.set("w", String(SOURCE_WIDTH));
  url.searchParams.set("q", "85");

  return url.toString();
};

export const generateWallpaperDepthMap = async (
  wallpaperUrl: string,
): Promise<Uint8Array<ArrayBuffer>> => {
  const response = await fetch(toModelSourceUrl(wallpaperUrl));

  if (!response.ok) {
    throw new Error(
      `Failed to download wallpaper for its depth map (${response.status} ${response.statusText})`,
    );
  }

  const { png } = await generateDepthMap(
    new Uint8Array(await response.arrayBuffer()),
  );

  // Copy into an ArrayBuffer-backed array, the type Prisma's Bytes expects.
  return new Uint8Array(png);
};

/**
 * A wallpaper without a depth map still works (the home page shows it flat),
 * so a failed generation is logged and skipped rather than aborting the caller.
 */
export const tryGenerateWallpaperDepthMap = async (
  wallpaperUrl: string,
): Promise<Uint8Array<ArrayBuffer> | null> => {
  try {
    return await generateWallpaperDepthMap(wallpaperUrl);
  } catch (error) {
    console.error(`Depth map generation failed for ${wallpaperUrl}`, error);

    return null;
  }
};
