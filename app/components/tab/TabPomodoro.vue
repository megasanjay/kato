<script setup lang="ts">
// Pomodoro timer - fully local, no API. Pick a preset and start it; nothing
// advances on its own. It stores when the timer ends, so it stays correct
// across reloads and background tabs.

const PRESETS = [
  { label: "Focus", minutes: 25 },
  { label: "Short break", minutes: 5 },
  { label: "Long break", minutes: 15 },
];

const toast = useToast();
const now = useNow();

const state = useCookie<{
  duration: number; // seconds the timer was set to
  endsAt: number | null; // set while running
  remaining: number; // seconds left while paused
}>("pomodoro-timer", {
  maxAge: 60 * 60 * 24,
  default: () => ({ duration: 25 * 60, endsAt: null, remaining: 25 * 60 }),
});

const running = computed(() => typeof state.value.endsAt === "number");

const secondsUntil = (endsAt: number, at: number) =>
  Math.max(0, Math.ceil((endsAt - at) / 1000));

const remaining = computed(() => {
  const { endsAt, remaining } = state.value;

  if (typeof endsAt !== "number" || !now.value) return remaining;

  // `now` only ticks once a second, so right after starting it can be slightly
  // older than `endsAt` assumes. Cap at the starting value so the display never
  // jumps up a second before counting down.
  return Math.min(remaining, secondsUntil(endsAt, now.value.valueOf()));
});

// Paused part-way through, as opposed to fresh and ready to start.
const isPaused = computed(
  () => !running.value && remaining.value !== state.value.duration,
);

const time = computed(() => {
  const total = remaining.value;
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");

  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
});

const progress = computed(() => 1 - remaining.value / state.value.duration);

const setMinutes = (minutes: number) => {
  state.value = {
    duration: minutes * 60,
    endsAt: null,
    remaining: minutes * 60,
  };
};

const durationMinutes = computed(() => state.value.duration / 60);

const activePreset = computed(
  () => PRESETS.find((p) => p.minutes === durationMinutes.value) ?? PRESETS[0]!,
);

const toggle = () => {
  state.value = running.value
    ? {
        ...state.value,
        endsAt: null,
        remaining: Math.min(
          state.value.remaining,
          secondsUntil(state.value.endsAt!, Date.now()),
        ),
      }
    : { ...state.value, endsAt: Date.now() + remaining.value * 1000 };
};

const reset = () => {
  state.value = {
    ...state.value,
    endsAt: null,
    remaining: state.value.duration,
  };
};

const playTone = () => {
  try {
    const ctx = new AudioContext();
    let offset = 0;

    for (const freq of [880, 660, 440]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + offset + 0.4,
      );
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.4);
      offset += 0.18;
    }

    setTimeout(() => ctx.close(), 2000);
  } catch {
    // AudioContext unavailable or blocked - skip the sound.
  }
};

watch(remaining, (left) => {
  if (left > 0 || !running.value) return;

  reset();
  playTone();

  toast.add({
    title: `${activePreset.value.label} complete`,
    description: `Your ${durationMinutes.value}-minute timer finished.`,
    icon: "i-lucide-timer",
    color: "neutral",
  });
});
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
