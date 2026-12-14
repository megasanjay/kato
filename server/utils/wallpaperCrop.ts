// Picks the focal point for a new landscape wallpaper by showing a vision model
// the ultrawide crops to choose from. Comparing finished crops works better than
// asking for coordinates, which models are imprecise at.
//
// No Nitro auto-imports in here: scripts/ imports this file directly.
import { z } from "zod";

import { DEFAULT_WALLPAPER_FOCAL_Y } from "../../shared/utils/wallpaperFocalPoint";
import type { WallpaperOrientation } from "../../shared/utils/wallpaperOrientation";

const MODEL = "anthropic/claude-haiku-5.5";
// Answers take about 5 seconds, but the odd request hangs until it's retried.
const TIMEOUT_MS = 20_000;
const ATTEMPTS = 2;

const CROP_RATIO = 21 / 9;
const CROP_PREVIEW_WIDTH = 768;
const FOCAL_POINTS = [0, 25, 50, 75, 100];

const PROMPT = `These are ${FOCAL_POINTS.length} crops of the same photo, numbered from the top of the photo to the bottom. One will be the full-screen wallpaper of a calm new tab page on an ultrawide monitor, with a large clock and the date over the middle.

Pick the crop with the best composition:
- Keep the main subject whole. Don't cut off peaks, treetops, roofs, heads or reflections that matter.
- Keep the horizon or skyline in view if the photo has one, with some space around it.
- Avoid crops that are mostly empty sky, blank foreground or clutter.
- If several are equally good, pick the one closest to the middle crop.`;

type Photo = { url: string; width: number; height: number };

const cropUrl = ({ url, width, height }: Photo, focalY: number) => {
  const cropHeight = Math.round(width / CROP_RATIO);
  // Same maths as CSS object-position, so the model sees what Kato will show.
  const top = Math.round((height - cropHeight) * (focalY / 100));
  const crop = new URL(url);

  crop.searchParams.delete("auto");
  crop.searchParams.set("fm", "jpg");
  crop.searchParams.set("q", "75");
  crop.searchParams.set("rect", `0,${top},${width},${cropHeight}`);
  crop.searchParams.set("w", String(CROP_PREVIEW_WIDTH));

  return crop.toString();
};

const responseSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

const answerSchema = z.object({
  crop: z.number().int().min(1).max(FOCAL_POINTS.length),
});

const askForFocalY = async (photo: Photo, apiKey: string) => {
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "user",
            content: [
              ...FOCAL_POINTS.flatMap((focalY, index) => [
                { type: "text", text: `Crop ${index + 1}:` },
                {
                  type: "image_url",
                  image_url: { url: cropUrl(photo, focalY) },
                },
              ]),
              { type: "text", text: PROMPT },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "best_crop",
            strict: true,
            schema: {
              type: "object",
              properties: {
                crop: {
                  type: "integer",
                  enum: FOCAL_POINTS.map((_, index) => index + 1),
                },
              },
              required: ["crop"],
              additionalProperties: false,
            },
          },
        },
        // Only route to providers that honour the JSON schema.
        provider: { require_parameters: true },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    throw new Error(
      `OpenRouter request failed (${response.status}): ${await response.text()}`,
    );
  }

  const { choices } = responseSchema.parse(await response.json());
  const { crop } = answerSchema.parse(JSON.parse(choices[0]!.message.content));

  return FOCAL_POINTS[crop - 1]!;
};

/**
 * Best focal point for a new wallpaper. Falls back to the center if the model
 * can't be reached, since admins can still adjust the crop by hand.
 */
export const pickWallpaperFocalY = async (
  photo: Photo,
  orientation: WallpaperOrientation,
): Promise<number> => {
  // Phones and photos this wide never trim the height, so there's no choice.
  if (orientation !== "landscape" || photo.width / photo.height >= CROP_RATIO) {
    return DEFAULT_WALLPAPER_FOCAL_Y;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    console.warn("OPENROUTER_API_KEY is not set, centering the wallpaper crop");

    return DEFAULT_WALLPAPER_FOCAL_Y;
  }

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return await askForFocalY(photo, apiKey);
    } catch (error) {
      console.error(
        `Picking a crop failed for ${photo.url} (attempt ${attempt}/${ATTEMPTS})`,
        error,
      );
    }
  }

  return DEFAULT_WALLPAPER_FOCAL_Y;
};
