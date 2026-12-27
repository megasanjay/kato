<script setup lang="ts">
// Scaled-down stand-in for the home page, so admins can judge text over a photo.
// It mirrors app/pages/index.vue (landscape) and MainMobileHome.vue (portrait)
// with placeholder content, so update it when those layouts change.
import type { Dayjs } from "dayjs";

const props = defineProps<{
  imageUrl: string;
  alt: string;
  date: string;
  /** Current time, shown on the mock clock. */
  now: Dayjs;
  orientation: "landscape" | "portrait";
  colorMode: "light" | "dark";
  focalY: number;
}>();

const dayjs = useDayjs();

const isPhone = computed(() => props.orientation === "portrait");

const greeting = computed(() => {
  const hour = props.now.hour();

  return `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}`;
});

const weekday = computed(() => dayjs(props.date).format("dddd"));
const monthDay = computed(() => dayjs(props.date).format("MMMM D"));

const TODO_WIDTHS = ["70%", "52%", "61%"];
const PHONE_TODO_WIDTHS = ["75%", "55%", "65%", "45%"];
const NAV_ICONS = [
  "i-lucide-focus",
  "i-lucide-sun-moon",
  "material-symbols:help-outline-rounded",
  "mingcute:settings-3-fill",
  "material-symbols:account-circle",
];
const PHONE_TAB_ICONS = [
  "i-lucide-list-check",
  "i-lucide-calendar-check",
  "basil:timer-solid",
  "i-lucide-rss",
];
</script>

<template>
  <div class="relative flex justify-center overflow-hidden">
    <div
      class="frame relative h-full overflow-hidden"
      :class="[colorMode, isPhone ? 'aspect-[9/19.5]' : 'w-full']"
    >
      <img
        :src="imageUrl"
        :alt="alt"
        loading="lazy"
        class="absolute inset-0 h-full w-full object-cover"
        :style="{ objectPosition: wallpaperObjectPosition(focalY) }"
      />

      <div class="edge-vignette absolute inset-0" />

      <div v-if="isPhone" class="phone" aria-hidden="true">
        <div class="wallpaper-vignette flex flex-col items-center">
          <span
            class="font-display text-[4.5em] leading-none font-semibold tracking-tighter tabular-nums"
          >
            {{ now.format("h:mm") }}
          </span>

          <span class="mt-[0.5em] whitespace-nowrap">
            <span class="font-medium">{{ weekday }}</span>, {{ monthDay }}
          </span>
        </div>

        <div class="bar mt-[2em] w-full opacity-60" />

        <div class="phone-panel">
          <div class="flex flex-1 flex-col gap-[1.1em] p-[1em]">
            <div
              v-for="width in PHONE_TODO_WIDTHS"
              :key="width"
              class="flex items-center gap-[0.75em]"
            >
              <span class="check" />
              <span class="bar" :style="{ width }" />
            </div>
          </div>

          <div
            class="border-fg/10 flex justify-around border-t py-[0.9em] opacity-60"
          >
            <UIcon
              v-for="icon in PHONE_TAB_ICONS"
              :key="icon"
              :name="icon"
              class="size-[1.25em]"
            />
          </div>
        </div>
      </div>

      <div v-else class="desktop" aria-hidden="true">
        <div class="top-left">
          <div class="wallpaper-vignette flex w-max flex-col">
            <span
              class="clock font-display -ml-[0.045em] leading-none font-semibold tracking-tighter tabular-nums"
            >
              {{ now.format("h:mm") }}
            </span>

            <span
              class="mt-[0.4em] text-[1.75em] leading-snug font-light tracking-tight"
            >
              <span class="font-medium">{{ weekday }}</span>, {{ monthDay }}
            </span>

            <span
              class="border-fg/20 mt-[1em] border-t pt-[1em] text-[1.125em] leading-snug font-medium"
            >
              {{ greeting }}
            </span>

            <!-- Stands in for the affirmation. -->
            <span class="bar mt-[0.6em] w-[80%]" />
          </div>
        </div>

        <div class="top-right">
          <div
            class="wallpaper-vignette flex w-[28em] max-w-full flex-col gap-[1em]"
          >
            <div class="flex items-center justify-between">
              <span
                class="font-display text-[1.5em] leading-none font-semibold tracking-tight"
              >
                To Do
              </span>

              <span class="flex gap-[1em]">
                <UIcon name="i-lucide-list-check" class="size-[1em]" />
                <UIcon name="i-lucide-calendar-check" class="size-[1em]" />
                <UIcon name="basil:timer-solid" class="size-[1em]" />
              </span>
            </div>

            <div
              v-for="width in TODO_WIDTHS"
              :key="width"
              class="flex items-center gap-[0.75em]"
            >
              <span class="check" />
              <span class="bar" :style="{ width }" />
            </div>
          </div>
        </div>

        <div class="bottom-left">
          <div
            class="wallpaper-vignette flex w-[32em] max-w-full flex-col gap-[1em]"
          >
            <div class="flex items-center justify-between">
              <span class="font-mono text-[1.5em] leading-none font-medium">
                25:00
              </span>

              <UIcon name="i-lucide-play" class="size-[1.25em]" />
            </div>

            <span class="bar w-full" />

            <div class="flex gap-[1em]">
              <UIcon name="mdi:food-apple" class="size-[1em]" />
              <UIcon name="glyphs:note-pad-1-bold" class="size-[1em]" />
              <UIcon name="i-lucide-rss" class="size-[1em]" />
            </div>
          </div>
        </div>

        <div class="bottom-right">
          <div
            class="wallpaper-vignette flex w-[24em] max-w-full flex-col items-end gap-[1.25em]"
          >
            <span class="bar w-full" />

            <div class="flex gap-[1.25em]">
              <UIcon
                v-for="icon in NAV_ICONS"
                :key="icon"
                :name="icon"
                class="size-[1.25em]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Sizes below follow the frame rather than the window, so one mock works from
   card thumbnails up to the fullscreen preview. */
.frame {
  container-type: size;
  /* The page's 40px blur would swamp a thumbnail. */
  --vignette-blur: 0px;
  --vignette-spread-x: 4em;
  --vignette-spread-y: 3em;
}

/* Set for both modes, since the wallpaper's mode can differ from the admin's.
   Values match the tokens in main.css. */
.frame.light {
  --wallpaper-fg: var(--color-zinc-950);
  --wallpaper-shadow: rgb(255 255 255 / 0.45);
  --wallpaper-vignette: rgb(255 255 255 / 0.7);
  --edge-mid: rgb(255 255 255 / 0.22);
  --edge-end: rgb(255 255 255 / 0.55);
}

.frame.dark {
  --wallpaper-fg: #fff;
  --wallpaper-shadow: rgb(0 0 0 / 0.35);
  --wallpaper-vignette: rgb(0 0 0 / 0.55);
  --edge-mid: rgb(0 0 0 / 0.28);
  --edge-end: rgb(0 0 0 / 0.68);
}

/* Same stops as the vignette in WallpaperImage.vue. */
.edge-vignette {
  background: radial-gradient(
    circle,
    transparent 35%,
    var(--edge-mid) 65%,
    var(--edge-end) 100%
  );
}

.desktop,
.phone {
  position: absolute;
  inset: 0;
  color: var(--wallpaper-fg);
  text-align: left;
  text-shadow: 0 0.05em 0.5em var(--wallpaper-shadow);
}

/* 1em is 16px on a 1440x810 window. */
.desktop {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-template-rows: repeat(12, minmax(0, 1fr));
  font-size: min(calc(100cqw / 90), calc(100cqh / 50));
}

.clock {
  font-size: min(12cqw, 20cqh);
  margin-left: -0.045em;
}

.top-left {
  grid-area: 2 / 2 / 7 / 7;
}

.top-right {
  grid-area: 2 / 7 / 7 / 12;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  opacity: 0.6;
}

.bottom-left {
  grid-area: 7 / 2 / 12 / 7;
  display: flex;
  align-items: flex-end;
  opacity: 0.6;
}

.bottom-right {
  grid-area: 7 / 8 / 12 / 12;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  opacity: 0.6;
}

/* 1em is 16px on a 390px wide phone. */
.phone {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 3.5em 0.75em 0.75em;
  font-size: calc(100cqw / 24.4);
}

.phone-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  margin-top: 1.5em;
  overflow: hidden;
  border-radius: 1em;
  background: var(--wallpaper-vignette);
  backdrop-filter: blur(1.25em);
}

.bar {
  display: block;
  height: 0.4em;
  border-radius: 1em;
  background: var(--wallpaper-fg);
  opacity: 0.6;
}

.check {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  border: max(1px, 0.08em) solid var(--wallpaper-fg);
  border-radius: 50%;
  opacity: 0.6;
}
</style>
