<script setup lang="ts">
// Pomodoro timer - fully local, no API. Pick a preset and start it; nothing
// advances on its own. State and the finish alerts live in usePomodoro so the
// timer keeps running while another tab is open.

const PRESETS = POMODORO_PRESETS;

const {
  durationMinutes,
  isPaused,
  progress,
  reset,
  running,
  setMinutes,
  time,
  toggle,
} = usePomodoro();
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="border-fg/15 flex items-center gap-3 border-b pb-2">
      <button
        v-for="preset in PRESETS"
        :key="preset.minutes"
        type="button"
        class="cursor-pointer text-sm transition-colors disabled:cursor-not-allowed"
        :class="
          durationMinutes === preset.minutes
            ? 'text-fg/85'
            : 'text-fg/45 hover:text-fg/70 disabled:hover:text-fg/45'
        "
        :disabled="running"
        @click="setMinutes(preset.minutes)"
      >
        {{ preset.label }}
      </button>
    </div>

    <div class="flex items-center gap-4">
      <p class="text-fg/85 flex-1 font-mono text-2xl font-medium tabular-nums">
        {{ time }}
      </p>

      <UTooltip text="Reset">
        <button
          type="button"
          class="text-fg/50 hover:text-fg/80 cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
          :disabled="!running && !isPaused"
          @click="reset"
        >
          <UIcon name="i-lucide-rotate-ccw" class="size-4" />
        </button>
      </UTooltip>

      <UTooltip :text="running ? 'Pause' : isPaused ? 'Resume' : 'Start'">
        <button
          type="button"
          class="border-fg/25 hover:border-fg/50 text-fg/80 flex size-9 cursor-pointer items-center justify-center rounded-full border transition-colors"
          @click="toggle"
        >
          <UIcon
            :name="running ? 'i-lucide-pause' : 'i-lucide-play'"
            class="size-4"
          />
        </button>
      </UTooltip>
    </div>

    <div class="bg-fg/15 h-0.5 overflow-hidden rounded-full">
      <div
        class="bg-fg/60 h-full rounded-full transition-[width] duration-1000 ease-linear"
        :style="{ width: `${progress * 100}%` }"
      />
    </div>
  </div>
</template>
