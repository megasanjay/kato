<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

// Pages can set `fillHeight` in definePageMeta to fit the viewport instead of scrolling.
const fillHeight = computed(() => route.meta.fillHeight === true);

const isActive = (path: string) => {
  if (path === "/admin") {
    return route.path === "/admin";
  }

  return route.path === path || route.path.startsWith(`${path}/`);
};

const items = computed<NavigationMenuItem[][]>(() => [
  [
    {
      label: "Go back to Kato",
      icon: "material-symbols:arrow-back",
      to: "/",
    },
    {
      label: "Wallpaper",
      icon: "material-symbols:image",
      to: "/settings/wallpaper",
      active: isActive("/settings/wallpaper"),
    },
    {
      label: "Countdown",
      icon: "material-symbols:timer",
      to: "/settings/countdown",
      active: isActive("/settings/countdown"),
    },
    {
      label: "RSS Feeds",
      icon: "material-symbols:rss-feed",
      to: "/settings/rss",
      active: isActive("/settings/rss"),
    },
  ],
]);
</script>

<template>
  <div
    class="bg-muted relative flex h-screen w-screen flex-col overflow-hidden"
  >
    <WallpaperImage overlay-mode="full" />

    <main
      class="z-10 h-full overflow-y-auto"
      :class="{ 'flex flex-col': fillHeight }"
    >
      <header
        class="border-default bg-default/75 sticky top-0 z-20 border-b backdrop-blur-xl"
      >
        <div
          class="mx-auto flex h-14 w-full max-w-5xl items-center px-4 sm:px-6 lg:px-8"
        >
          <UNavigationMenu
            :items="items"
            color="neutral"
            class="-ml-2.5 min-w-0 flex-1"
          />

          <ColorModeToggle class="-mr-1.5 shrink-0" />
        </div>
      </header>

      <div
        class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        :class="{ 'flex min-h-0 flex-1 flex-col': fillHeight }"
      >
        <slot />
      </div>
    </main>
  </div>
</template>
