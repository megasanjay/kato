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
    { name: "viewport", content: "width=device-width, initial-scale=1" },
    {
      name: "theme-color",
      content: colorMode.value === "dark" ? "#18181b" : "#ffffff",
      key: "theme-color",
    },
  ],
});

useSeoMeta({
  titleTemplate: "%s",
  twitterCard: "summary_large_image",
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
