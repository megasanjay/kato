import "dotenv/config";
import dayjs from "dayjs";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

import imageThemes from "../app/assets/data/imageThemes.json";
import { getWallpaperColorMode } from "../shared/utils/wallpaperColorMode";
import { getWallpaperParallax } from "../shared/utils/wallpaperParallax";
import {
  WALLPAPER_ORIENTATIONS,
  type WallpaperOrientation,
} from "../shared/utils/wallpaperOrientation";
import { rankWallpaperPhotos } from "../shared/utils/wallpaperSelection";
import { pickWallpaperFocalY } from "../server/utils/wallpaperCrop";
import { tryGenerateWallpaperDepthMap } from "../server/utils/wallpaperDepth";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

const now = dayjs();

// How long wallpapers stay in the table. Duplicate checks only see rows that
// are still here, so this is also how long before a photo can come back.
const RETENTION_DAYS = 90;

// Returns a theme not used in previous days. If all themes have been used,
// returns the one used least recently so themes cycle fairly over time.
const selectTheme = async (): Promise<string> => {
  const allImages = await prisma.background.findMany({
    orderBy: { date: "desc" },
    select: { theme: true, date: true },
  });

  const usedThemeSet = new Set(allImages.map((img) => img.theme));
  const neverUsed = imageThemes.filter((t) => !usedThemeSet.has(t));

  if (neverUsed.length > 0) {
    return neverUsed[Math.floor(Math.random() * neverUsed.length)];
  }

  // All themes have been used at least once - find the oldest.
  // allImages is ordered date desc so the first occurrence of each theme = most recent use.
  const lastUsed = new Map<string, string>();
  for (const img of allImages) {
    if (!lastUsed.has(img.theme)) {
      lastUsed.set(img.theme, img.date);
    }
  }

  const sorted = imageThemes
    .map((t) => ({ theme: t, date: lastUsed.get(t) ?? "0000-00-00" }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return sorted[0].theme;
};

// Fetches the day's wallpapers: a landscape photo for wide screens and a
// portrait photo for phones, both from the same theme. Only fetches the ones
// still missing, so days saved before portrait wallpapers get theirs added.
const generateImages = async (searchDate: string) => {
  const existing = await prisma.background.findMany({
    where: { date: searchDate },
    select: { orientation: true, theme: true },
  });

  const missing = WALLPAPER_ORIENTATIONS.filter(
    (orientation) => !existing.some((row) => row.orientation === orientation),
  );

  if (missing.length === 0) {
    console.log(`Already have images for ${searchDate}`);

    return;
  }

  // Keep the day's theme if one of its wallpapers is already saved.
  const theme = existing[0]?.theme ?? (await selectTheme());

  console.log(`Using theme "${theme}" for ${searchDate}`);

  for (const orientation of missing) {
    await generateImage(searchDate, theme, orientation);
  }
};

const generateImage = async (
  searchDate: string,
  theme: string,
  orientation: WallpaperOrientation,
) => {
  const response = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(theme)}&orientation=${orientation}&order_by=latest&per_page=30`,
    {
      headers: {
        Authorization: `Client-ID ${ACCESS_KEY}`,
      },
    },
  );

  if (!response.ok) {
    console.error(
      `Unsplash API error: ${response.status} ${response.statusText}`,
    );

    return;
  }

  const { results } = await response.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const photos: any[] = results;

  for (const photo of rankWallpaperPhotos(photos, orientation)) {
    const duplicate = await prisma.background.findFirst({
      where: { imageID: photo.id },
    });

    if (duplicate) {
      console.log(`Image ${photo.id} already exists, skipping`);
      continue;
    }

    const detailsRes = await fetch(
      `https://api.unsplash.com/photos/${photo.id}`,
      {
        headers: {
          Authorization: `Client-ID ${ACCESS_KEY}`,
        },
      },
    );

    if (!detailsRes.ok) {
      console.error(
        `Failed to fetch details for ${photo.id}: ${detailsRes.status} ${detailsRes.statusText}`,
      );

      return;
    }

    const details = await detailsRes.json();
    const { city, country } = details.location;

    let { description } = photo;
    if (!description) {
      description = photo.alt_description || "None provided";
    }

    const { username } = photo.user;
    const authorName = photo.user.name;
    const portfolioUrl =
      photo.user.portfolio_url || `https://unsplash.com/@${username}`;

    const url = `${photo.urls.raw}&auto=format`;

    console.log(`Generating depth map for ${photo.id}`);
    const depthMap = await tryGenerateWallpaperDepthMap(url);
    const focalY = await pickWallpaperFocalY(
      { url, width: photo.width, height: photo.height },
      orientation,
    );

    await prisma.background.create({
      data: {
        username,
        authorName,
        portfolioUrl,
        city: city || "Unknown",
        country: country || "Unknown",
        date: searchDate,
        description,
        imageID: photo.id,
        theme,
        orientation,
        url,
        unsplashUrl: photo.links.html,
        blurhash: photo.blur_hash ?? "",
        colorMode: getWallpaperColorMode(photo.blur_hash),
        depthMap,
        parallax: getWallpaperParallax(
          theme,
          (details.tags ?? []).map((tag: { title: string }) => tag.title),
        ),
        focalY,
      },
    });

    console.log(
      `Saved ${orientation} image ${photo.id} for ${searchDate} (${getWallpaperColorMode(photo.blur_hash)} color mode, ${depthMap ? "with" : "without"} depth map, focal point ${focalY}%)`,
    );
    break;
  }
};

// Analyzes wallpapers saved before the colorMode column existed.
const backfillColorModes = async () => {
  const pending = await prisma.background.findMany({
    where: { colorMode: null },
    select: { id: true, date: true, blurhash: true },
  });

  for (const wallpaper of pending) {
    const colorMode = getWallpaperColorMode(wallpaper.blurhash);

    await prisma.background.update({
      where: { id: wallpaper.id },
      data: { colorMode },
    });

    console.log(`Set ${colorMode} color mode for ${wallpaper.date}`);
  }
};

const main = async () => {
  const today = now.format("YYYY-MM-DD");
  const tomorrow = now.add(1, "day").format("YYYY-MM-DD");
  const dayAfterTomorrow = now.add(2, "day").format("YYYY-MM-DD");
  const dayAfterThat = now.add(3, "day").format("YYYY-MM-DD");

  await generateImages(today);
  await generateImages(tomorrow);
  await generateImages(dayAfterTomorrow);
  await generateImages(dayAfterThat);

  await backfillColorModes();

  console.log("Deleting old images");

  const cutoff = now.subtract(RETENTION_DAYS, "day").format("YYYY-MM-DD");

  await prisma.background.deleteMany({
    where: {
      date: { lt: cutoff },
    },
  });

  console.log("Done");

  process.exit(0);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
