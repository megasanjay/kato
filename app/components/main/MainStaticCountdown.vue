<script lang="ts" setup>
import { useMounted } from "@vueuse/core";

withDefaults(defineProps<{ align?: "start" | "end" }>(), { align: "end" });

// The server's clock and timezone differ from the user's, so nothing renders
// until mounted.
const mounted = useMounted();

const { data, error } = await useFetch("/api/static-countdown", {
  key: "static-countdown",
});

if (error.value) {
  console.error("Failed to load static countdown:", error.value);
}

const interval = computed(() =>
  normalizeStaticCountdownInterval(data.value?.intervalName),
);
const displayStyle = computed(() =>
  normalizeStaticCountdownStyle(data.value?.displayStyle),
);

const workHours = computed(() =>
  normalizeWorkHours(data.value?.workStartHour, data.value?.workEndHour),
);

const { now, shownNow, catchingUp } = useCatchUpNow((lastShown) => {
  // If a new period began while away, fill up from its start rather than
  // replaying every period in between.
  const { startedAt } = getCountdownProgress(
    interval.value,
    now.value,
    workHours.value,
  );

  return Math.max(lastShown, startedAt);
});

const progress = computed(() => ({
  ...getCountdownProgress(interval.value, shownNow.value, workHours.value),
  // The time left changes width as it counts, which would shake the whole line
  // during a catch-up, so it goes straight to the real value.
  detail: getCountdownProgress(interval.value, now.value, workHours.value)
    .detail,
}));
</script>

<template>
  <div class="w-full max-w-sm">
    <CountdownDisplay
      v-if="mounted"
      :progress="progress"
      :display-style="displayStyle"
      :align="align"
      :catching-up="catchingUp"
    />
  </div>
</template>
