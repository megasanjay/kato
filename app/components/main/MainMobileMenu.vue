<script setup lang="ts">
// Phone stand-in for MainNavigationButtons: one menu with only what's useful
// on mobile. The admin dashboard stays desktop-only.
import type { DropdownMenuItem } from "@nuxt/ui";

const { loggedIn, clear } = useUserSession();
const { colorMode, toggle } = useWallpaperColorMode();

const isLogoutConfirmOpen = ref(false);

const items = computed<DropdownMenuItem[][]>(() => {
  const isDark = colorMode.value === "dark";

  return [
    [
      {
        label: isDark ? "Light mode" : "Dark mode",
        icon: isDark ? "i-lucide-sun" : "i-lucide-moon",
        onSelect: () => toggle(),
      },
      {
        label: "Settings",
        icon: "mingcute:settings-3-fill",
        to: "/settings/wallpaper",
      },
      {
        label: "About Kato",
        icon: "material-symbols:help-outline-rounded",
        to: "/about",
      },
    ],
    loggedIn.value
      ? [
          {
            label: "Profile",
            icon: "material-symbols:account-circle",
            to: "/profile",
          },
          {
            label: "Log out",
            icon: "line-md:log-out",
            color: "error",
            onSelect: () => {
              isLogoutConfirmOpen.value = true;
            },
          },
        ]
      : [{ label: "Log in", icon: "line-md:log-in", to: "/login" }],
  ];
});

const handleLogout = async () => {
  await clear();
  isLogoutConfirmOpen.value = false;
};
</script>

<template>
  <div>
    <UDropdownMenu :items="items" :content="{ align: 'end' }">
      <UButton
        icon="i-lucide-menu"
        aria-label="Open menu"
        variant="ghost"
        color="neutral"
        size="lg"
        class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
      />
    </UDropdownMenu>

    <UModal
      v-model:open="isLogoutConfirmOpen"
      title="Log out of your Kato account?"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="soft"
            @click="isLogoutConfirmOpen = false"
          />

          <UButton
            label="Log out"
            color="error"
            variant="solid"
            @click="handleLogout"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
