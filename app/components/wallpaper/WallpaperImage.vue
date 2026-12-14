<script setup lang="ts">
// Wallpaper loader that fetches the current day's image and renders the backdrop.
import { useEventListener, useMediaQuery } from "@vueuse/core";
import { decode } from "blurhash";

// Max shift as a fraction of the viewport height. The library default (0.03)
// is tuned for inline photos and feels seasick at full-screen size.
const PARALLAX_STRENGTH = 0.02;

// img-auto-parallax draws from a copy of the photo capped at 2048px, which looks
// soft stretched across an ultrawide window, so those show the plain photo.
// 9:4 sits above a 16:9 monitor's window once browser toolbars shorten it.
const ULTRAWIDE_QUERY = "(min-width: 2048px) and (min-aspect-ratio: 9/4)";

const dayjs = useDayjs();
const toast = useToast();
const isImageLoaded = ref(false);
const blurhashDataUrl = ref<string | null>(null);
const wallpaperImg = useTemplateRef<HTMLImageElement>("wallpaperImg");
const props = withDefaults(
  defineProps<{
    overlayMode?: "vignette" | "full";
  }>(),
  {
    overlayMode: "vignette",
  },
);

const today = dayjs().format("YYYY-MM-DD");

// Portrait photo on phones, landscape everywhere else.
const orientation = useWallpaperOrientation();

const { data, error } = await useFetch(`/api/wallpaper/${today}`, {
  method: "GET",
  query: { orientation },
});

if (error.value) {
  toast.add({
    title: "Error fetching wallpaper",
    description:
      error.value.data?.message ||
      "An error occurred while fetching the wallpaper.",
    icon: "material-symbols:error",
    color: "error",
  });
}

const image = computed(() => {
  if (!data.value) return null;

  return typeof data.value === "string" ? JSON.parse(data.value) : data.value;
});

const wallpaperUrl = computed(() => image.value?.url ?? null);
// Applied to every layer so the blurhash, photo and parallax stay lined up.
const objectPosition = computed(() =>
  wallpaperObjectPosition(image.value?.focalY),
);
const depthMapUrl = computed<string | null>(
  () => image.value?.depthMapUrl ?? null,
);

// Parallax is layered over the plain <img> and only revealed once it renders,
// so SSR, no-WebGPU browsers and wallpapers without a depth map look the same
// as before. Only the home page (vignette mode) gets it: the other layouts blur
// the wallpaper behind panels.
const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
const isUltrawide = useMediaQuery(ULTRAWIDE_QUERY);
// Settings > Wallpaper toggle.
const { preferences } = useUserPreferences();
const isParallaxDefined = ref(false);
const isParallaxReady = ref(false);
const hasParallaxFailed = ref(false);

const wantsParallax = computed(
  () =>
    props.overlayMode === "vignette" &&
    preferences.value.wallpaperParallax &&
    !!wallpaperUrl.value &&
    !!depthMapUrl.value &&
    !prefersReducedMotion.value &&
    !isUltrawide.value &&
    !hasParallaxFailed.value,
);

const showParallax = computed(
  () => wantsParallax.value && isParallaxDefined.value,
);

// Loaded lazily so pages without parallax never download the element. With a
// precomputed depth map it never loads the depth model or ONNX Runtime either.
const defineParallax = async () => {
  if (isParallaxDefined.value) return;

  try {
    await import("img-auto-parallax/define");
    isParallaxDefined.value = true;
  } catch (e) {
    console.error("Failed to load wallpaper parallax", e);
    hasParallaxFailed.value = true;
  }
};

// Decode at 1×1 to get the average color - pure JS, safe to run on the server.
const blurhashBgColor = computed(() => {
  const hash = image.value?.blurhash;
  if (!hash) return "rgb(30,41,59)"; // slate-800 fallback
  try {
    const px = decode(hash, 1, 1);

    return `rgb(${px[0]},${px[1]},${px[2]})`;
  } catch {
    return "rgb(30,41,59)";
  }
});

const paintBlurhash = (hash: string) => {
  const isPortrait = image.value?.orientation === "portrait";
  const W = isPortrait ? 18 : 32;
  const H = isPortrait ? 32 : 18;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const pixels = decode(hash, W, H);
  const imageData = ctx.createImageData(W, H);
  imageData.data.set(pixels);
  ctx.putImageData(imageData, 0, 0);
  blurhashDataUrl.value = canvas.toDataURL();
};

// Phones tilt the wallpaper with the gyro; everything else follows the mouse.
// (A finger dragging across the page would fight with swiping the tabs.)
const isCoarsePointer = useCoarsePointer();
const parallaxTrigger = computed(() =>
  isCoarsePointer.value ? "gyro" : "page-hover",
);

// iOS only shares the gyro after asking, and only from a tap. The wallpaper
// sits behind the page, so ask on the first tap anywhere while parallax is
// showing, but only the very first time; after that Settings > Wallpaper asks.
const motion = useMotionPermission();

useEventListener(
  () =>
    showParallax.value &&
    isCoarsePointer.value &&
    motion.shouldAutoAsk() &&
    motion.needsPermission()
      ? document
      : undefined,
  "click",
  () => {
    if (motion.shouldAutoAsk()) motion.request();
  },
);

watch(
  wantsParallax,
  (wanted) => {
    if (wanted && import.meta.client) defineParallax();
    // Fade in again next time, e.g. going from ultrawide back to split screen.
    if (!wanted) isParallaxReady.value = false;
  },
  { immediate: true },
);

onMounted(() => {
  motion.detectGranted();

  const hash = image.value?.blurhash;
  if (hash) paintBlurhash(hash);

  // If the image was already cached by the browser, @load won't fire again.
  if (wallpaperImg.value?.complete) {
    isImageLoaded.value = true;
  }
});

watch(wallpaperUrl, () => {
  isImageLoaded.value = false;
  isParallaxReady.value = false;
  hasParallaxFailed.value = false;

  // E.g. the layout switched between phone and wide, swapping photos.
  const hash = image.value?.blurhash;
  if (hash && import.meta.client) paintBlurhash(hash);
});

const overlayClass = computed(() => {
  if (props.overlayMode === "full") {
    // Washed-out, softly blurred wallpaper so light UI surfaces stay legible.
    return "bg-white/65 backdrop-blur-md dark:bg-zinc-950/70";
  }

  // Edge vignette that matches the color mode: light edges behind dark text on
  // bright wallpapers (light mode), dark edges behind white text otherwise.
  return "bg-[radial-gradient(circle,transparent_35%,rgba(255,255,255,0.22)_65%,rgba(255,255,255,0.55)_100%)] dark:bg-[radial-gradient(circle,transparent_35%,rgba(0,0,0,0.28)_65%,rgba(0,0,0,0.68)_100%)]";
});
</script>

<template>
  <div
    class="background-image-container absolute inset-0 z-0 overflow-hidden"
    :style="{ backgroundColor: blurhashBgColor }"
  >
    <img
      v-if="blurhashDataUrl"
      class="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
      :class="isImageLoaded ? 'opacity-0' : 'opacity-100'"
      :style="{ objectPosition }"
      :src="blurhashDataUrl"
      alt=""
      aria-hidden="true"
    />

    <img
      v-show="wallpaperUrl"
      ref="wallpaperImg"
      class="wallpaper-image absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
      :class="isImageLoaded ? 'opacity-100' : 'opacity-0'"
      :style="{ objectPosition }"
      :src="wallpaperUrl ?? undefined"
      crossorigin="anonymous"
      alt="Wallpaper"
      @load="isImageLoaded = true"
      @error="isImageLoaded = false"
    />

    <!-- Same crossorigin as the <img> above, so both share one download. -->
    <img-auto-parallax
      v-if="showParallax"
      class="absolute inset-0 block h-full w-full object-cover transition-opacity duration-700"
      :class="isParallaxReady ? 'opacity-100' : 'opacity-0'"
      :style="{ objectPosition }"
      :src="wallpaperUrl"
      :src-depth="depthMapUrl"
      crossorigin="anonymous"
      alt=""
      aria-hidden="true"
      :trigger="parallaxTrigger"
      :strength="PARALLAX_STRENGTH"
      @parallax-ready="isParallaxReady = true"
      @parallax-error="hasParallaxFailed = true"
    />

    <div
      class="pointer-events-none absolute inset-0 z-10 transition-opacity duration-700"
      :class="overlayClass"
    />
  </div>
</template>
