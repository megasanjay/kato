<script setup lang="ts">
// The greeting with the day's affirmation under it. Short windows only have room
// for one above the bottom left tabs, so there they take turns in the same spot.
import {
  useMediaQuery,
  usePreferredReducedMotion,
  useTimeoutFn,
} from "@vueuse/core";

defineProps<{ greeting: string }>();

const GREETING_MS = 6_000;
const AFFIRMATION_MS = 20_000;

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

// ---- Taking turns ----

const isShort = useMediaQuery("(max-height: 56rem)");
const reducedMotion = usePreferredReducedMotion();

const showAffirmation = ref(false);

const { start, stop } = useTimeoutFn(
  () => {
    showAffirmation.value = !showAffirmation.value;
  },
  () => (showAffirmation.value ? AFFIRMATION_MS : GREETING_MS),
  { immediate: false },
);

const takingTurns = computed(() => isShort.value && !!affirmation.value);

watch(
  [takingTurns, showAffirmation],
  () => {
    stop();

    if (!takingTurns.value) {
      showAffirmation.value = false;
      return;
    }

    // With reduced motion it changes once, then stays on the affirmation.
    if (showAffirmation.value && reducedMotion.value === "reduce") return;

    start();
  },
  { immediate: true },
);

const greetingHidden = computed(
  () => takingTurns.value && showAffirmation.value,
);
const affirmationHidden = computed(
  () => takingTurns.value && !showAffirmation.value,
);

const HIDDEN_CLASS = "opacity-0 blur-sm";
</script>

<template>
  <div :class="{ grid: isShort }">
    <!-- Hidden with opacity, so the spot keeps its height between turns. -->
    <p
      class="text-fg/90 text-base font-medium tracking-tight transition-[opacity,filter] duration-700 ease-in-out lg:text-lg"
      :class="[
        isShort && 'col-start-1 row-start-1',
        greetingHidden && HIDDEN_CLASS,
      ]"
      :aria-hidden="greetingHidden"
    >
      {{ greeting }}
    </p>

    <!-- It must not widen the clock's block, which sets the divider's length. So
         it wraps to that width (w-0 min-w-full), or in short windows runs past
         it to take fewer lines, with a negative margin cancelling its width. -->
    <Transition name="fast-fade-blur">
      <p
        v-if="affirmation"
        class="text-fg/80 line-clamp-3 text-base leading-snug font-light tracking-tight text-balance transition-[opacity,filter] duration-700 ease-in-out lg:text-lg"
        :class="[
          isShort
            ? 'col-start-1 row-start-1 -mr-104 w-104'
            : 'mt-1 w-0 min-w-full',
          affirmationHidden && HIDDEN_CLASS,
        ]"
        :aria-hidden="affirmationHidden"
      >
        {{ affirmation }}
      </p>
    </Transition>
  </div>
</template>
