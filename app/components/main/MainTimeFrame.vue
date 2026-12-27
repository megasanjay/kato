<script setup lang="ts">
// Live clock component that refreshes the displayed time once per second.
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });

const dayjs = useDayjs();

const now = ref(dayjs());

const formattedTime = computed(() => {
  return now.value.format("h:mm");
});
const weekday = computed(() => now.value.format("dddd"));
const formattedDate = computed(() => now.value.format("MMMM D"));

const { user } = useUserSession();

const greeting = computed(() => {
  const hour = now.value.hour();
  const timeOfDay = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const name = user.value?.firstName || user.value?.username;

  return name ? `Good ${timeOfDay}, ${name}` : `Good ${timeOfDay}`;
});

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
    <!-- Sized by height as well as width, so the clock stays clear of the
         bottom left tabs in short windows. The negative margin offsets the
         digits' side bearing, so they line up with the text. -->
    <h1
      class="text-fg font-display leading-none font-semibold tracking-tighter tabular-nums [text-shadow:0_2px_16px_var(--wallpaper-shadow)]"
      :class="
        compact
          ? 'text-center text-7xl'
          : 'home-rise -ml-[0.045em] text-[clamp(5rem,min(12vw,20vh),13rem)]'
      "
    >
      {{ formattedTime }}
    </h1>

    <p
      class="text-fg/90 w-full font-light tracking-tight [text-shadow:0_1px_8px_var(--wallpaper-shadow)]"
      :class="
        compact
          ? 'mt-2 text-center text-lg'
          : 'home-rise mt-3 text-xl [--rise-delay:80ms] lg:text-2xl xl:text-3xl'
      "
    >
      <span class="font-medium">{{ weekday }}</span>, {{ formattedDate }}
    </p>

    <div
      v-if="!compact"
      class="home-rise border-fg/20 mt-5 border-t pt-5 [--rise-delay:160ms] [text-shadow:0_1px_8px_var(--wallpaper-shadow)]"
    >
      <p class="text-fg/90 text-base font-medium tracking-tight lg:text-lg">
        {{ greeting }}
      </p>

      <!-- w-0 min-w-full: wraps to the clock's width instead of widening it.
           Short windows have no room for it above the bottom left tabs. -->
      <MainAffirmations
        class="mt-1 line-clamp-3 w-0 min-w-full [@media(max-height:56rem)]:hidden"
      />
    </div>
  </div>
</template>
