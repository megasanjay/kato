// Generates parallax depth maps for wallpapers saved without one: rows from
// before the depthMap column existed, or ones whose generation failed.
//
//   pnpm scripts:backfill:depth:maps           # only rows missing a map
//   pnpm scripts:backfill:depth:maps --force   # regenerate every row
import "dotenv/config";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

import { generateWallpaperDepthMap } from "../server/utils/wallpaperDepth";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const force = process.argv.includes("--force");

const main = async () => {
  const wallpapers = await prisma.background.findMany({
    where: force ? {} : { depthMap: null },
    orderBy: { date: "desc" },
    select: { id: true, date: true, imageID: true, url: true },
  });

  console.log(
    `Generating depth maps for ${wallpapers.length} wallpaper(s)${force ? " (--force)" : ""}`,
  );

  let failed = 0;

  for (const [index, wallpaper] of wallpapers.entries()) {
    const label = `[${index + 1}/${wallpapers.length}] ${wallpaper.date} (${wallpaper.imageID})`;

    try {
      const startedAt = Date.now();
      const depthMap = await generateWallpaperDepthMap(wallpaper.url);

      await prisma.background.update({
        where: { id: wallpaper.id },
        data: { depthMap },
      });

      console.log(
        `${label}: ${Math.round(depthMap.byteLength / 1024)} KB in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`,
      );
    } catch (error) {
      failed++;
      console.error(`${label}: failed`, error);
    }
  }

  console.log(
    `Done: ${wallpapers.length - failed} generated, ${failed} failed`,
  );

  process.exit(failed > 0 ? 1 : 0);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
