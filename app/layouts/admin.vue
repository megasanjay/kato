<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

// Set by /admin/wallpaper to drop the max width for side-by-side previews.
const ultrawide = useState("admin-ultrawide", () => false);

const isActive = (path: string) => {
  if (path === "/admin") {
    return route.path === "/admin";
  }

  return route.path === path || route.path.startsWith(`${path}/`);
};

const items = computed<NavigationMenuItem[][]>(() => [
  [
    {
      label: "Kato",
      icon: "fluent-emoji-flat:sun-with-face",
      to: "/",
    },
    {
      label: "Wallpaper",
      icon: "material-symbols:image",
      to: "/admin/wallpaper",
      active: isActive("/admin/wallpaper"),
    },
    {
      label: "Affirmations",
      icon: "material-symbols:format-quote",
      to: "/admin/affirmations",
      active: isActive("/admin/affirmations"),
    },
    {
      label: "Users",
      icon: "material-symbols:group",
      to: "/admin/users",
      active: isActive("/admin/users"),
    },
    {
      label: "RSS",
      icon: "material-symbols:rss-feed",
      to: "/admin/rss",
      active: isActive("/admin/rss"),
    },
    {
      label: "Metrics",
      icon: "material-symbols:monitoring",
      to: "/admin/metrics",
      active: isActive("/admin/metrics"),
    },
  ],
]);
</script>

<template>
  <div
    class="bg-muted relative flex h-screen w-screen flex-col overflow-hidden"
  >
    <WallpaperImage overlay-mode="full" />

    <main class="z-10 h-full overflow-y-auto">
      <header
        class="border-default bg-default/75 sticky top-0 z-20 border-b backdrop-blur-xl"
      >
        <div
          class="mx-auto flex h-14 w-full items-center px-4 sm:px-6 lg:px-8"
          :class="{ 'max-w-(--ui-container)': !ultrawide }"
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
        class="mx-auto w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        :class="{ 'max-w-(--ui-container)': !ultrawide }"
      >
        <slot />
      </div>
    </main>
  </div>
</template>
