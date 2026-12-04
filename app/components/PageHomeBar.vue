<script setup lang="ts">
// "← Home" row at the very top of standalone pages (profile, about, legal),
// matching the phone header of the settings pages.
</script>

<template>
  <UContainer class="flex h-14 max-w-3xl items-center">
    <UButton
      icon="i-heroicons-arrow-left-20-solid"
      label="Home"
      to="/"
      color="neutral"
      variant="ghost"
      size="sm"
      class="-ml-2"
    />
  </UContainer>
</template>
