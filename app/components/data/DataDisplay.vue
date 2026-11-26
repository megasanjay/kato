<script setup lang="ts">
// Generic title-and-content presenter with a slot fallback for custom rendering.
const props = defineProps({
  title: {
    default: "",
    type: String,
  },
  content: {
    default: "",
    type: [String, Number],
  },
});

const hasContent = computed(
  () =>
    props.content !== "" &&
    props.content !== null &&
    props.content !== undefined,
);
</script>

<template>
  <div class="min-w-0 space-y-1">
    <p class="text-muted truncate text-xs font-medium tracking-wide uppercase">
      {{ title }}
    </p>

    <p
      v-if="hasContent"
      class="text-highlighted text-2xl font-semibold tracking-tight tabular-nums"
    >
      {{ content }}
    </p>

    <slot v-else />
  </div>
</template>
