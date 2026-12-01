<script setup lang="ts">
// Wallpaper loader that fetches the current day's image and renders the backdrop.
import { useMediaQuery } from "@vueuse/core";
import { decode } from "blurhash";

// Max shift as a fraction of the viewport height. The library default (0.03)
// is tuned for inline photos and feels seasick at full-screen size.
const PARALLAX_STRENGTH = 0.02;

const dayjs = useDayjs();
const toast = useToast();
const isImageLoaded = ref(false);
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

const { data, error } = await useFetch(`/api/wallpaper/${today}`, {
  method: "GET",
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
const depthMapUrl = computed<string | null>(
  () => image.value?.depthMapUrl ?? null,
);

// Parallax is layered over the plain <img> and only revealed once it renders,
// so SSR, no-WebGPU browsers and wallpapers without a depth map look the same
// as before. Only the home page (vignette mode) gets it: the other layouts blur
// the wallpaper behind panels.
const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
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

// Rendered on the server as an inline style so the placeholder is in the very
// first paint, before Tailwind or any JS has loaded.
const blurhashDataUrl = computed(() =>
  blurhashToDataUrl(image.value?.blurhash),
);

const containerStyle = computed(() => ({
  backgroundColor: blurhashBgColor.value,
  backgroundImage: blurhashDataUrl.value
    ? `url("${blurhashDataUrl.value}")`
    : undefined,
  backgroundSize: "cover",
  backgroundPosition: "center",
}));

// Start downloading the wallpaper as soon as the HTML arrives instead of after
// the stylesheets and the <img> are parsed. crossorigin must match the <img> so
// the preloaded response is reused.
// The preconnect (DNS + TCP + TLS to the image host) is hoisted above the
// stylesheets by unhead, so the handshake is under way before the preload is
// even parsed. crossorigin must match too, or the browser opens a second
// connection for the anonymous-CORS request.
const wallpaperOrigin = computed(() => {
  if (!wallpaperUrl.value) return null;
  try {
    return new URL(wallpaperUrl.value).origin;
  } catch {
    return null; // relative URL - same origin, nothing to preconnect
  }
});

useHead(() => ({
  htmlAttrs: { style: `background-color: ${blurhashBgColor.value}` },
  link: wallpaperUrl.value
    ? [
        ...(wallpaperOrigin.value
          ? [
              {
                rel: "preconnect",
                href: wallpaperOrigin.value,
                crossorigin: "anonymous" as const,
              },
            ]
          : []),
        {
          rel: "preload",
          as: "image",
          href: wallpaperUrl.value,
          crossorigin: "anonymous",
          fetchpriority: "high",
        },
      ]
    : [],
}));

// Wait for the image to be decoded before fading it in, so the fade doesn't
// start on a frame that is still decoding (which shows as a hitch or a pop).
const onImageLoad = async () => {
  const img = wallpaperImg.value;
  try {
    await img?.decode();
  } catch {
    // decode() can reject for images that are still fine to show.
  }
  if (img?.src) isImageLoaded.value = true;
};

watch(
  wantsParallax,
  (wanted) => {
    if (wanted && import.meta.client) defineParallax();
  },
  { immediate: true },
);

onMounted(() => {
  // The image may have finished loading before hydration, in which case @load
  // already fired with no listener attached.
  if (wallpaperImg.value?.complete && wallpaperImg.value.naturalWidth > 0) {
    onImageLoad();
  }
});

watch(wallpaperUrl, () => {
  isImageLoaded.value = false;
  isParallaxReady.value = false;
  hasParallaxFailed.value = false;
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
    :style="containerStyle"
  >
    <img
      v-show="wallpaperUrl"
      ref="wallpaperImg"
      class="wallpaper-image absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
      :class="isImageLoaded ? 'opacity-100' : 'opacity-0'"
      :src="wallpaperUrl ?? undefined"
      crossorigin="anonymous"
      fetchpriority="high"
      alt="Wallpaper"
      @load="onImageLoad"
      @error="isImageLoaded = false"
    />

    <!-- Same crossorigin as the <img> above, so both share one download. -->
    <img-auto-parallax
      v-if="showParallax"
      class="absolute inset-0 block h-full w-full object-cover transition-opacity duration-700"
      :class="isParallaxReady ? 'opacity-100' : 'opacity-0'"
      :src="wallpaperUrl"
      :src-depth="depthMapUrl"
      crossorigin="anonymous"
      alt=""
      aria-hidden="true"
      trigger="page-hover"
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
