<script setup lang="ts">
// Render inside <DevOnly>, which strips these from production builds.
const replayCatchUp = () => window.dispatchEvent(new Event(DEV_CATCH_UP_EVENT));
</script>

<template>
  <div class="fixed top-2 left-2 z-50 flex gap-1">
    <UButton
      label="Chime"
      icon="i-lucide-bell"
      color="neutral"
      variant="soft"
      size="xs"
      @click="playCountdownChime(Date.now())"
    />

    <UButton
      label="Time catch-up"
      icon="i-lucide-fast-forward"
      color="neutral"
      variant="soft"
      size="xs"
      @click="replayCatchUp"
    />
  </div>
</template>
