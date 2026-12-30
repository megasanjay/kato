<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    progress: CountdownProgress;
    displayStyle: StaticCountdownStyle;
    size?: "sm" | "lg";
    align?: "start" | "end";
    /** Set while progress changes every frame, so the bar keeps up with it. */
    catchingUp?: boolean;
  }>(),
  { size: "sm", align: "end", catchingUp: false },
);

const percentage = computed(() => (props.progress.fraction * 100).toFixed(1));

const dotState = (index: number) => {
  if (index === props.progress.current) return "current";
  if (index < props.progress.filled) return "filled";

  return "empty";
};
</script>

<template>
  <div
    class="flex w-full flex-col gap-1.5"
    :class="align === 'end' ? 'items-end' : 'items-start'"
  >
    <p
      class="flex items-baseline gap-1.5 tabular-nums"
      :class="size === 'sm' ? 'text-fg/60 text-[10px]' : 'text-fg/70 text-sm'"
    >
      <span class="text-fg/90 font-medium">{{ progress.title }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ progress.detail }}</span>
      <template v-if="progress.active">
        <span aria-hidden="true">·</span>
        <span>{{ percentage }}%</span>
      </template>
    </p>

    <div
      v-if="displayStyle === 'bar'"
      class="bg-fg/10 w-full overflow-hidden rounded-full"
      :class="size === 'sm' ? 'h-1' : 'h-2'"
      role="progressbar"
      :aria-valuenow="Number(percentage)"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="progress.title"
    >
      <div
        class="bg-fg/70 h-full rounded-full"
        :class="{ 'transition-[width] duration-1000 ease-linear': !catchingUp }"
        :style="{ width: `${progress.fraction * 100}%` }"
      />
    </div>

    <div
      v-else
      class="grid w-full"
      :class="[
        align === 'end' ? 'justify-end' : 'justify-start',
        size === 'sm'
          ? 'grid-cols-[repeat(auto-fit,4px)] gap-[2px]'
          : 'grid-cols-[repeat(auto-fit,8px)] gap-1',
      ]"
      role="progressbar"
      :aria-valuenow="Number(percentage)"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="progress.title"
    >
      <span
        v-for="index in progress.dotCount"
        :key="index"
        class="rounded-[1px] transition-colors duration-500"
        :class="[
          size === 'sm' ? 'size-1' : 'size-2',
          {
            'bg-fg/10': dotState(index - 1) === 'empty',
            'bg-fg/50': dotState(index - 1) === 'filled',
            'bg-fg/90': dotState(index - 1) === 'current',
            // Each new dot would restart the pulse, which flickers mid-run.
            'countdown-pulse': dotState(index - 1) === 'current' && !catchingUp,
          },
        ]"
      />
    </div>
  </div>
</template>

<style scoped>
@keyframes countdown-pulse {
  /* Starts fully opaque, so the pulse resumes without a jump. */
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.4;
  }
}

.countdown-pulse {
  animation: countdown-pulse 2s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .countdown-pulse {
    animation: none;
  }
}
</style>
