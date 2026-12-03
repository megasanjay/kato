// Pomodoro timer state, shared by the Pomodoro tab and the page-wide alerts
// (tab title, sound, toast) so the timer keeps working while another tab of the
// app is open. Fully local: it stores when the timer ends in a cookie, so it
// stays correct across reloads and background tabs.

interface PomodoroState {
  duration: number; // seconds the timer was set to
  endsAt: number | null; // set while running
  remaining: number; // seconds left while paused
}

export const POMODORO_PRESETS = [
  { label: "Focus", minutes: 25 },
  { label: "Short break", minutes: 5 },
  { label: "Long break", minutes: 15 },
];

// One cookie ref per app, created in a detached scope so it keeps syncing after
// whichever component first asked for it unmounts.
const usePomodoroCookie = () => {
  const nuxtApp = useNuxtApp() as ReturnType<typeof useNuxtApp> & {
    _pomodoroState?: Ref<PomodoroState>;
  };

  nuxtApp._pomodoroState ??= effectScope(true).run(() =>
    useCookie<PomodoroState>("pomodoro-timer", {
      maxAge: 60 * 60 * 24,
      default: () => ({ duration: 25 * 60, endsAt: null, remaining: 25 * 60 }),
    }),
  )!;

  return nuxtApp._pomodoroState;
};

const secondsUntil = (endsAt: number, at: number) =>
  Math.max(0, Math.ceil((endsAt - at) / 1000));

export const formatPomodoroTime = (total: number) => {
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");

  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

export const usePomodoro = () => {
  const state = usePomodoroCookie();
  const now = useNow();

  const running = computed(() => typeof state.value.endsAt === "number");

  const remaining = computed(() => {
    const { endsAt, remaining } = state.value;

    if (typeof endsAt !== "number" || !now.value) return remaining;

    // `now` only ticks once a second, so right after starting it can be slightly
    // older than `endsAt` assumes. Cap at the starting value so the display
    // never jumps up a second before counting down.
    return Math.min(remaining, secondsUntil(endsAt, now.value.valueOf()));
  });

  // Paused part-way through, as opposed to fresh and ready to start.
  const isPaused = computed(
    () => !running.value && remaining.value !== state.value.duration,
  );

  const time = computed(() => formatPomodoroTime(remaining.value));

  const progress = computed(() => 1 - remaining.value / state.value.duration);

  const durationMinutes = computed(() => state.value.duration / 60);

  const activePreset = computed(
    () =>
      POMODORO_PRESETS.find((p) => p.minutes === durationMinutes.value) ??
      POMODORO_PRESETS[0]!,
  );

  const setMinutes = (minutes: number) => {
    state.value = {
      duration: minutes * 60,
      endsAt: null,
      remaining: minutes * 60,
    };
  };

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

  return {
    activePreset,
    durationMinutes,
    isPaused,
    progress,
    remaining,
    reset,
    running,
    setMinutes,
    time,
    toggle,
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

// How long the title flashes if the page is already in front when it finishes.
const FLASH_WHILE_VISIBLE_MS = 6000;

/**
 * Page-wide timer side effects. Call once from a component that stays mounted:
 * shows the time left in the tab title while running, and when it finishes
 * plays a tone, shows a toast and flashes the title until the page is looked at.
 */
export const usePomodoroAlerts = () => {
  const toast = useToast();
  const { activePreset, durationMinutes, remaining, reset, running, time } =
    usePomodoro();

  // The time left is only known once the client clock starts.
  const mounted = ref(false);
  const flashMessage = ref<string | null>(null);
  const flashOn = ref(false);
  let flashTimer: ReturnType<typeof setInterval> | null = null;
  let flashTimeout: ReturnType<typeof setTimeout> | null = null;

  const isLookedAt = () =>
    document.visibilityState === "visible" && document.hasFocus();

  const stopFlashing = () => {
    if (flashTimer) clearInterval(flashTimer);
    if (flashTimeout) clearTimeout(flashTimeout);
    flashTimer = null;
    flashTimeout = null;
    flashMessage.value = null;
    flashOn.value = false;
  };

  const startFlashing = (message: string) => {
    stopFlashing();
    flashMessage.value = message;
    flashOn.value = true;
    flashTimer = setInterval(() => {
      flashOn.value = !flashOn.value;
    }, 1000);

    // Already watching the page: a short flash is enough. Otherwise keep going
    // until they come back to it.
    if (isLookedAt()) {
      flashTimeout = setTimeout(stopFlashing, FLASH_WHILE_VISIBLE_MS);
    }
  };

  const onAttention = () => {
    if (flashMessage.value && !flashTimeout && isLookedAt()) {
      flashTimeout = setTimeout(stopFlashing, 2000);
    }
  };

  onMounted(() => {
    mounted.value = true;
    window.addEventListener("focus", onAttention);
    document.addEventListener("visibilitychange", onAttention);
  });

  onBeforeUnmount(() => {
    stopFlashing();
    window.removeEventListener("focus", onAttention);
    document.removeEventListener("visibilitychange", onAttention);
  });

  watch(running, (isRunning) => {
    if (isRunning) stopFlashing();
  });

  watch(remaining, (left) => {
    if (left > 0 || !running.value) return;

    const { label } = activePreset.value;
    const minutes = durationMinutes.value;

    reset();
    playTone();
    startFlashing(`⏰ ${label} complete`);

    toast.add({
      title: `${label} complete`,
      description: `Your ${minutes}-minute timer finished.`,
      icon: "mdi:food-apple",
      color: "neutral",
    });
  });

  useHead({
    title: () => {
      if (flashMessage.value) {
        // Alternate with the plain site name so the tab visibly blinks.
        return flashOn.value ? flashMessage.value : SITE_NAME;
      }

      if (mounted.value && running.value && remaining.value > 0) {
        return `${time.value} · ${activePreset.value.label}`;
      }

      return SITE_NAME;
    },
  });
};
