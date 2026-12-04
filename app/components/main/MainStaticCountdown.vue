<script lang="ts" setup>
withDefaults(defineProps<{ align?: "start" | "end" }>(), { align: "end" });

const now = useNow();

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

const progress = computed(() =>
  now.value
    ? getCountdownProgress(interval.value, now.value, workHours.value)
    : null,
);
</script>

<template>
  <div class="w-full max-w-sm">
    <CountdownDisplay
      v-if="progress"
      :progress="progress"
      :display-style="displayStyle"
      :align="align"
    />
  </div>
</template>
