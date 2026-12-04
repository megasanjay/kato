<script setup lang="ts">
// Root app shell responsible for global document metadata and page rendering.
const colorMode = useColorMode();

// Kato's color mode follows the day's wallpaper (bright photo -> light mode,
// dark photo -> dark mode) unless the person overrode it today.
const { data: appearance } = await useWallpaperAppearance();
const { readOverride, bootstrapScript } = useWallpaperColorMode();
const wallpaperColorMode = computed(() => appearance.value?.colorMode ?? null);

useHead(() => ({
  script: wallpaperColorMode.value
    ? [
        {
          key: "kato-wallpaper-color-mode",
          tagPriority: "critical" as const,
          innerHTML: bootstrapScript(wallpaperColorMode.value),
        },
      ]
    : [],
}));

onMounted(() => {
  // The head script normally handles this already; this covers cases where it
  // couldn't run (e.g. storage blocked).
  if (wallpaperColorMode.value) {
    colorMode.preference = readOverride() ?? wallpaperColorMode.value;
  }
});

// Switching between the phone and wide layouts swaps the portrait and
// landscape wallpapers, which can have different color modes.
watch(wallpaperColorMode, (mode) => {
  if (mode) colorMode.preference = readOverride() ?? mode;
});
useHead({
  htmlAttrs: {
    lang: "en",
  },
  link: [
    {
      href: "/favicon-96x96.png",
      rel: "icon",
      sizes: "96x96",
      type: "image/png",
    },
    { href: "/favicon.svg", rel: "icon", type: "image/svg+xml" },
    { href: "/favicon.ico", rel: "shortcut icon" },
    {
      href: "/apple-touch-icon.png",
      rel: "apple-touch-icon",
      sizes: "180x180",
    },
    { href: "/site.webmanifest", rel: "manifest" },
  ],
  script: [
    {
      // Umami analytics. data-domains limits tracking to the production
      // domain, so localhost and preview deploys don't pollute the stats.
      key: "umami",
      src: "https://umami.sanjaysoundarajan.dev/mushroom",
      defer: true,
      "data-website-id": "fc671c70-c727-40a9-9f82-6f037edaf154",
      "data-domains": "kato.day",
    },
  ],
  meta: [
    { charset: "utf-8" },
    {
      name: "viewport",
      content: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
    {
      name: "theme-color",
      content: colorMode.value === "dark" ? "#18181b" : "#ffffff",
      key: "theme-color",
    },
    // Installed to the home screen (see public/site.webmanifest): open
    // full-screen, with the wallpaper running under a translucent status bar.
    // The home page pads itself with the safe-area insets.
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "Kato" },
    {
      name: "apple-mobile-web-app-status-bar-style",
      content: "black-translucent",
    },
  ],
});

// Search and social metadata shared by every page. Pages set their own
// title/description; everything else falls back to these defaults.
const route = useRoute();
const { siteUrl } = useRuntimeConfig().public;

// Canonical URL without query string or hash, so ?redirect=... variants of a
// page are not indexed as duplicates.
const canonicalUrl = computed(
  () => `${siteUrl}${route.path === "/" ? "/" : route.path.replace(/\/$/, "")}`,
);

// Account-only and admin pages are not useful in search results.
const noIndex = computed(
  () =>
    route.path === "/404" ||
    ROBOTS_DISALLOW.some((path) => route.path.startsWith(path)),
);

useHead({
  link: [{ rel: "canonical", href: canonicalUrl, key: "canonical" }],
});

useSeoMeta({
  titleTemplate: (title) =>
    !title || title.includes(SITE_NAME)
      ? title || SITE_NAME
      : `${title} · ${SITE_NAME}`,
  description: SITE_DESCRIPTION,
  ogSiteName: SITE_NAME,
  ogType: "website",
  ogLocale: "en_US",
  ogUrl: canonicalUrl,
  ogImage: `${siteUrl}/web-app-manifest-512x512.png`,
  ogImageAlt: "Kato logo",
  twitterCard: "summary",
  robots: () =>
    noIndex.value
      ? "noindex, nofollow"
      : "index, follow, max-image-preview:large",
});
</script>

<template>
  <UApp>
    <NuxtLoadingIndicator />

    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
