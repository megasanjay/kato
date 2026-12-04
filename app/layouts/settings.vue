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

// Phones: the full row doesn't fit, so the sections move into a menu and the
// header shows only the current one.
const mobileItems = computed<DropdownMenuItem[][]>(() => [sections.value]);

const currentSection = computed(() =>
  sections.value.find((section) => section.active),
);
</script>

<template>
  <div class="bg-muted relative flex h-dvh w-screen flex-col overflow-hidden">
    <WallpaperImage overlay-mode="full" />

    <main
      class="z-10 h-full overflow-y-auto"
      :class="{ 'md:flex md:flex-col': fillHeight }"
    >
      <header
        class="border-default bg-default/75 sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] backdrop-blur-xl"
      >
        <div
          class="mx-auto flex h-14 w-full max-w-5xl items-center px-4 sm:px-6 lg:px-8"
        >
          <UNavigationMenu
            :items="items"
            color="neutral"
            class="-ml-2.5 hidden min-w-0 flex-1 md:flex"
          />

          <div class="flex min-w-0 flex-1 items-center gap-1 md:hidden">
            <UButton
              to="/"
              icon="material-symbols:arrow-back"
              aria-label="Go back to Kato"
              color="neutral"
              variant="ghost"
              class="-ml-2.5"
            />

            <span class="text-highlighted truncate text-sm font-medium">
              {{ currentSection?.label ?? "Settings" }}
            </span>
          </div>

          <ColorModeToggle class="shrink-0 md:-mr-1.5" />

          <UDropdownMenu :items="mobileItems" :content="{ align: 'end' }">
            <UButton
              icon="i-lucide-menu"
              aria-label="Open settings menu"
              color="neutral"
              variant="ghost"
              class="-mr-1.5 md:hidden"
            />
          </UDropdownMenu>
        </div>
      </header>

      <div
        class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        :class="{ 'md:flex md:min-h-0 md:flex-1 md:flex-col': fillHeight }"
      >
        <slot />
      </div>
    </main>
  </div>
</template>
