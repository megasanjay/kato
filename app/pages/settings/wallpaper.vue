<script lang="ts" setup>
// Today's wallpaper with its Unsplash credit, plus the last week of wallpapers.
import { decode } from "blurhash";

definePageMeta({
  middleware: ["auth"],
  layout: "settings",
  fillHeight: true,
});

useSeoMeta({
  title: "Wallpaper",
});

type Wallpaper = {
  username: string;
  city: string;
  country: string;
  date: string;
  description: string;
  url: string;
  unsplashUrl: string;
  authorName: string;
  portfolioUrl: string;
  blurhash: string;
  focalY: number;
};

const HISTORY_LENGTH = 7;
// Unsplash's attribution guidelines ask for these on every link back to them.
const UTM_PARAMS = { utm_source: "kato", utm_medium: "referral" };

const dayjs = useDayjs();
const toast = useToast();
const today = dayjs().format("YYYY-MM-DD");
// Same photos as the home page: portrait on phones, landscape elsewhere.
const orientation = useWallpaperOrientation();

const { data, error, status } = await useFetch<Wallpaper[]>(
  "/api/wallpaper/recent",
  {
    key: `wallpaper-recent-${today}`,
    query: { before: today, limit: HISTORY_LENGTH, orientation },
  },
);

if (error.value) {
  toast.add({
    title: "Unable to load wallpapers",
    description:
      error.value.data?.message ||
      "An error occurred while loading recent wallpapers.",
    color: "error",
  });
}

const wallpapers = computed(() => data.value ?? []);
const selectedDate = ref<string | null>(null);

const selected = computed(
  () =>
    wallpapers.value.find(({ date }) => date === selectedDate.value) ??
    wallpapers.value[0] ??
    null,
);

// Adds or replaces query params on a URL, leaving it untouched if it can't be parsed.
const withParams = (url: string, params: Record<string, string>) => {
  try {
    const parsed = new URL(url);
    for (const [key, value] of Object.entries(params)) {
      parsed.searchParams.set(key, value);
    }

    return parsed.toString();
  } catch {
    return url;
  }
};

// Stored URLs are Unsplash "raw" images, which accept imgix resize params.
const sizedImage = (url: string, width: number) =>
  withParams(url, { w: String(width), q: "75", fit: "max" });

const profileUrl = (username: string) =>
  withParams(`https://unsplash.com/@${username}`, UTM_PARAMS);

const unsplashHome = withParams("https://unsplash.com", UTM_PARAMS);

const capitalize = (text: string) =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

const locationOf = (wallpaper: Wallpaper) =>
  [wallpaper.city, wallpaper.country].filter(Boolean).join(", ");

// Shows the portfolio button only when it points somewhere other than the Unsplash profile.
const hasSeparatePortfolio = (wallpaper: Wallpaper) => {
  const portfolio = wallpaper.portfolioUrl?.trim();

  return (
    Boolean(portfolio) &&
    !portfolio.startsWith(`https://unsplash.com/@${wallpaper.username}`)
  );
};

// Average blurhash color: cheap, works during SSR, and fills the frame instantly.
const averageColor = (hash: string) => {
  try {
    const [r, g, b] = decode(hash, 1, 1);

    return `rgb(${r},${g},${b})`;
  } catch {
    return undefined;
  }
};

// Blurred previews need a canvas, so they are painted after mount.
const blurPreviews = ref<Record<string, string>>({});

const paintBlurPreview = (hash: string) => {
  try {
    const width = 32;
    const height = 18;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;

    const imageData = context.createImageData(width, height);
    imageData.data.set(decode(hash, width, height));
    context.putImageData(imageData, 0, 0);

    return canvas.toDataURL();
  } catch {
    return null;
  }
};

// Painted after mount (so hydration matches the server); the average color
// covers the frame until then.
const paintBlurPreviews = (list: Wallpaper[]) => {
  for (const { blurhash } of list) {
    if (blurhash && !blurPreviews.value[blurhash]) {
      const preview = paintBlurPreview(blurhash);
      if (preview) blurPreviews.value[blurhash] = preview;
    }
  }
};

onMounted(() => paintBlurPreviews(wallpapers.value));
watch(wallpapers, paintBlurPreviews);

const placeholderStyle = (hash: string) => ({
  backgroundColor: averageColor(hash),
  backgroundImage: blurPreviews.value[hash]
    ? `url(${blurPreviews.value[hash]})`
    : undefined,
});

// Tracks which images have finished loading or failed, keyed by URL.
const loaded = ref<Record<string, boolean>>({});
const failed = ref<Record<string, boolean>>({});

const markLoaded = (url: string) => {
  loaded.value[url] = true;
};

const markFailed = (url: string) => {
  failed.value[url] = true;
};

// Cached images can finish before hydration, so their load event never reaches Vue.
const heroImage = useTemplateRef<HTMLImageElement>("heroImage");

const heroSrc = computed(() =>
  selected.value ? sizedImage(selected.value.url, 1600) : "",
);

onMounted(() => {
  if (heroImage.value?.complete && heroImage.value.naturalWidth > 0) {
    markLoaded(heroSrc.value);
  }
});

const { preferences } = useUserPreferences();
const updatePreferences = useUpdateUserPreferences();

const parallaxEnabled = computed({
  get: () => preferences.value.wallpaperParallax,
  set: (wallpaperParallax) => updatePreferences({ wallpaperParallax }),
});

// On iPhone the gyro needs permission, asked from a tap: turning the switch on
// is that tap. Checked after mount since it depends on the browser.
const motion = useMotionPermission();
const motionNeedsPermission = ref(false);

onMounted(() => {
  motionNeedsPermission.value = motion.needsPermission();
});

const setParallax = (enabled: boolean) => {
  if (enabled && motionNeedsPermission.value) motion.request();

  parallaxEnabled.value = enabled;
};

const dateLabel = (date: string) =>
  date === today ? "Today" : dayjs(date).format("dddd, MMMM D");
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-6">
    <UPageHeader
      class="shrink-0"
      title="Wallpaper"
      description="Today's photo, who took it, and the ones that came before."
    />

    <UCard class="shrink-0" :ui="{ body: 'p-4 sm:px-6 sm:py-4' }">
      <USwitch
        :model-value="parallaxEnabled"
        label="Wallpaper motion"
        description="Gently moves the home wallpaper as you move your mouse or tilt your phone."
        @update:model-value="setParallax"
      />

      <div
        v-if="
          parallaxEnabled &&
          motionNeedsPermission &&
          motion.state.value !== 'granted'
        "
        class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 pl-11 text-sm"
      >
        <template v-if="motion.state.value === 'denied'">
          <p class="text-muted">
            Motion access is off, so the wallpaper won't follow your phone's
            tilt. You can allow it again in your browser's settings.
          </p>
        </template>

        <template v-else>
          <p class="text-muted">Tilting needs access to your phone's motion.</p>

          <UButton
            label="Allow motion access"
            icon="material-symbols:screen-rotation-alt"
            color="neutral"
            variant="outline"
            size="xs"
            @click="motion.request()"
          />
        </template>
      </div>
    </UCard>

    <USkeleton
      v-if="status === 'pending' && !selected"
      class="min-h-48 w-full flex-1 rounded-xl"
    />

    <UCard
      v-else-if="!selected"
      :ui="{ body: 'flex flex-col items-center gap-2 py-12 text-center' }"
    >
      <UIcon
        name="material-symbols:image-not-supported"
        class="text-muted size-8"
      />

      <p class="text-highlighted text-sm font-medium">No wallpapers yet</p>

      <p class="text-muted text-sm">
        Today's wallpaper hasn't been generated. Check back a little later.
      </p>
    </UCard>

    <template v-else>
      <!-- On desktop the photo takes whatever height is left, so the page never
           scrolls. On phones the page scrolls and the photo keeps a 4:3 frame. -->
      <UCard
        as="figure"
        :ui="{
          root: 'flex min-h-0 flex-1 flex-col overflow-hidden',
          body: 'flex min-h-0 flex-1 flex-col p-0 sm:p-0',
        }"
      >
        <div
          class="relative aspect-[4/3] w-full bg-cover bg-center md:aspect-auto md:min-h-48 md:flex-1"
          :style="placeholderStyle(selected.blurhash)"
        >
          <img
            v-if="!failed[heroSrc]"
            ref="heroImage"
            :key="heroSrc"
            :src="heroSrc"
            :alt="
              capitalize(selected.description) ||
              `Wallpaper for ${dateLabel(selected.date)}`
            "
            class="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
            :class="loaded[heroSrc] ? 'opacity-100' : 'opacity-0'"
            :style="{
              objectPosition: wallpaperObjectPosition(selected.focalY),
            }"
            @load="markLoaded(heroSrc)"
            @error="markFailed(heroSrc)"
          />

          <div
            v-else
            class="text-inverted absolute inset-0 flex items-center justify-center gap-2 bg-black/30 text-sm"
          >
            <UIcon name="material-symbols:broken-image" class="size-5" />
            Couldn't load this image
          </div>
        </div>

        <figcaption class="flex shrink-0 flex-col gap-4 p-4 sm:px-6 sm:py-5">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <UBadge
                v-if="selected.date === today"
                label="Today"
                color="neutral"
                variant="subtle"
              />

              <span v-else class="text-muted">
                {{ dateLabel(selected.date) }}
              </span>

              <span
                v-if="locationOf(selected)"
                class="text-muted inline-flex items-center gap-1"
              >
                <UIcon
                  name="material-symbols:location-on-outline"
                  class="size-4"
                />
                {{ locationOf(selected) }}
              </span>
            </div>

            <p
              class="text-highlighted text-lg leading-snug font-medium text-pretty"
            >
              {{ capitalize(selected.description) || "Untitled photo" }}
            </p>
          </div>

          <div
            class="border-default flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p class="text-toned text-sm">
              Photo by
              <ULink
                v-if="selected.username"
                :to="profileUrl(selected.username)"
                target="_blank"
                class="text-highlighted font-medium hover:underline"
              >
                {{ selected.authorName || `@${selected.username}` }}
              </ULink>
              <span v-else class="text-highlighted font-medium">
                {{ selected.authorName || "an unknown photographer" }}
              </span>
              on
              <ULink
                :to="unsplashHome"
                target="_blank"
                class="text-highlighted font-medium hover:underline"
              >
                Unsplash
              </ULink>
            </p>

            <div class="flex flex-wrap gap-2">
              <UButton
                v-if="hasSeparatePortfolio(selected)"
                :to="selected.portfolioUrl"
                target="_blank"
                color="neutral"
                variant="ghost"
                size="sm"
                icon="material-symbols:link"
              >
                Portfolio
              </UButton>

              <UButton
                v-if="selected.unsplashUrl?.trim()"
                :to="withParams(selected.unsplashUrl, UTM_PARAMS)"
                target="_blank"
                color="neutral"
                variant="outline"
                size="sm"
                trailing-icon="material-symbols:open-in-new"
              >
                View on Unsplash
              </UButton>
            </div>
          </div>
        </figcaption>
      </UCard>

      <section v-if="wallpapers.length > 1" class="shrink-0 space-y-3">
        <h2 class="text-highlighted text-sm font-semibold">Past week</h2>

        <ul class="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-3">
          <li v-for="wallpaper in wallpapers" :key="wallpaper.date">
            <button
              type="button"
              class="group focus-visible:ring-primary w-full cursor-pointer rounded-lg text-left focus-visible:ring-2 focus-visible:outline-none"
              :aria-pressed="wallpaper.date === selected.date"
              :aria-label="`Show wallpaper for ${dateLabel(wallpaper.date)}`"
              @click="selectedDate = wallpaper.date"
            >
              <div
                class="relative aspect-video overflow-hidden rounded-lg bg-cover bg-center ring-2 transition"
                :class="
                  wallpaper.date === selected.date
                    ? 'ring-inverted'
                    : 'group-hover:ring-accented ring-transparent'
                "
                :style="placeholderStyle(wallpaper.blurhash)"
              >
                <img
                  v-if="!failed[sizedImage(wallpaper.url, 320)]"
                  :src="sizedImage(wallpaper.url, 320)"
                  alt=""
                  loading="lazy"
                  class="h-full w-full object-cover"
                  :style="{
                    objectPosition: wallpaperObjectPosition(wallpaper.focalY),
                  }"
                  @error="markFailed(sizedImage(wallpaper.url, 320))"
                />
              </div>

              <span
                class="mt-1.5 block text-xs"
                :class="
                  wallpaper.date === selected.date
                    ? 'text-highlighted font-medium'
                    : 'text-muted'
                "
              >
                {{
                  wallpaper.date === today
                    ? "Today"
                    : dayjs(wallpaper.date).format("ddd D")
                }}
              </span>
            </button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
