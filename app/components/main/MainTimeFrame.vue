<script setup lang="ts">
// Live clock component that refreshes the displayed time once per second.
const dayjs = useDayjs();

const now = ref(dayjs());

const formattedTime = computed(() => {
  return now.value.format("h:mm");
});
const formattedDate = computed(() => now.value.format("dddd, MMMM D, YYYY"));

let intervalId: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  intervalId = setInterval(() => {
    now.value = dayjs();
  }, 1000);
});

onBeforeUnmount(() => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = undefined;
  }
});
</script>

<template>
  <div
    class="wallpaper-vignette flex w-max flex-col [--vignette-spread-x:6rem] [--vignette-spread-y:4rem]"
  >
    <h1
      class="text-fg font-display text-center text-8xl leading-none font-semibold tracking-tighter tabular-nums [text-shadow:0_2px_16px_var(--wallpaper-shadow)] md:text-9xl"
    >
      {{ formattedTime }}
    </h1>

    <p
      class="text-fg/90 mt-3 w-full text-center text-2xl font-light tracking-tight [text-shadow:0_1px_8px_var(--wallpaper-shadow)] md:text-3xl"
    >
      {{ formattedDate }}
    </p>
  </div>
</template>
