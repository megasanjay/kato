<script setup lang="ts">
const now = useNow();

// Follows the user's clock, so a tab left open overnight gets the new day's.
const today = computed(() => now.value?.format("YYYY-MM-DD"));

const affirmation = ref("");

watch(today, async (date) => {
  if (!date) return;

  // Not every day has an affirmation; those respond with a 404.
  const data = await $fetch<string | { affirmation: string }>(
    `/api/affirmation/${date}`,
  ).catch(() => null);

  // The endpoint sends a JSON string, which may arrive already parsed.
  const parsed = typeof data === "string" ? JSON.parse(data) : data;

  affirmation.value = parsed?.affirmation ?? "";
});
</script>

<template>
  <Transition name="fast-fade-blur">
    <p
      v-if="affirmation"
      class="text-fg/80 text-base leading-snug font-light tracking-tight text-balance lg:text-lg"
    >
      {{ affirmation }}
    </p>
  </Transition>
</template>
