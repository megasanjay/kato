<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

// Pages can set `fillHeight` in definePageMeta to fit the viewport instead of
// scrolling. Desktop only: on phones the page scrolls as usual.
const fillHeight = computed(() => route.meta.fillHeight === true);

const isActive = (path: string) => {
  if (path === "/admin") {
    return route.path === "/admin";
  }

  return route.path === path || route.path.startsWith(`${path}/`);
};

const sections = computed(() => [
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
]);

const items = computed<NavigationMenuItem[][]>(() => [
  [
    {
      label: "Go back to Kato",
      icon: "material-symbols:arrow-back",
      to: "/",
    },
    ...sections.value,
  ],
]);

// Phones: the full row doesn't fit, so the sections move into a menu shaped
// like the home page's.
const { colorMode, toggle: toggleColorMode } = useWallpaperColorMode();

const mobileItems = computed<DropdownMenuItem[][]>(() => {
  const isDark = colorMode.value === "dark";

  return [
    sections.value,
    [
      {
        label: isDark ? "Light mode" : "Dark mode",
        icon: isDark ? "i-lucide-sun" : "i-lucide-moon",
        onSelect: () => toggleColorMode(),
      },
    ],
  ];
});
</script>

<template>
  <div class="bg-muted relative flex h-dvh w-screen flex-col overflow-hidden">
    <WallpaperImage overlay-mode="full" />

    <main
      class="z-10 h-full overflow-y-auto"
      :class="{ 'md:flex md:flex-col': fillHeight }"
    >
      <!-- Desktop: a sticky bar. Phones: just the back and menu buttons at the
           top of the page, scrolling with it like on the profile page. -->
      <header
        class="md:border-default md:bg-default/75 z-20 pt-[env(safe-area-inset-top)] md:sticky md:top-0 md:border-b md:backdrop-blur-xl"
      >
        <div
          class="mx-auto flex h-14 w-full max-w-5xl items-center px-4 sm:px-6 lg:px-8"
        >
          <UNavigationMenu
            :items="items"
            color="neutral"
            class="-ml-2.5 hidden min-w-0 flex-1 md:flex"
          />

          <!-- Phones: same back button as the profile page, same menu button
               as the home page. Each page shows its own title below. -->
          <div class="flex min-w-0 flex-1 items-center md:hidden">
            <UButton
              icon="i-heroicons-arrow-left-20-solid"
              label="Home"
              to="/"
              color="neutral"
              variant="ghost"
              size="sm"
              class="-ml-2"
            />
          </div>

          <div class="hidden shrink-0 md:block">
            <ColorModeToggle class="-mr-1.5" />
          </div>

          <UDropdownMenu :items="mobileItems" :content="{ align: 'end' }">
            <UButton
              icon="i-lucide-menu"
              aria-label="Open menu"
              color="neutral"
              variant="ghost"
              size="lg"
              class="-mr-2 md:hidden"
            />
          </UDropdownMenu>
        </div>
      </header>

      <div
        class="mx-auto w-full max-w-5xl px-4 pt-2 pb-6 sm:px-6 sm:pb-8 md:pt-8 lg:px-8"
        :class="{ 'md:flex md:min-h-0 md:flex-1 md:flex-col': fillHeight }"
      >
        <slot />
      </div>
    </main>
  </div>
</template>
