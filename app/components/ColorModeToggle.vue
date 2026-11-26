<script setup lang="ts">
// Light/dark switch. Kato picks the mode from the day's wallpaper; this lets
// people override it until the wallpaper changes.
defineOptions({ inheritAttrs: false });

const { colorMode, toggle } = useWallpaperColorMode();

const isDark = computed(() => colorMode.value === "dark");
</script>

<template>
  <ClientOnly>
    <UButton
      :icon="isDark ? 'i-lucide-moon' : 'i-lucide-sun'"
      :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
      color="neutral"
      variant="ghost"
      v-bind="$attrs"
      @click="toggle"
    />

    <template #fallback>
      <div class="size-9" />
    </template>
  </ClientOnly>
</template>
