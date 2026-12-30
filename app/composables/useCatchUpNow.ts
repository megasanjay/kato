import {
  promiseTimeout,
  transition,
  TransitionPresets,
  useMediaQuery,
} from "@vueuse/core";

// Longer than any normal gap between ticks, so only a hidden tab or a sleeping
// computer sets off a catch-up.
const CATCH_UP_AFTER_MS = 5000;

// A tab that has just come back drops frames while the browser repaints it, so
// let that settle before moving.
const START_DELAY_MS = 200;

// Longer absences run for longer, levelling off so nobody is kept waiting.
const catchUpDuration = (gapMs: number) =>
  Math.min(600 + 300 * Math.log2(1 + gapMs / 60_000), 2600);

/** Window event that replays the catch-up. Only listened for in development. */
export const DEV_CATCH_UP_EVENT = "kato:dev-catch-up";

// Pretend absence for the replay. The days make the longer countdown periods
// move, and the extra hours move the clock, which ignores whole 12-hour laps.
const DEV_AWAY_MS = (10 * 24 + 3) * 60 * 60 * 1000;

/**
 * Current time that holds still while the tab is hidden, then runs forward to
 * the present on return. `startFrom` picks where that run begins (both times
 * and its result are in ms), so long absences can be shortened.
 */
export const useCatchUpNow = (
  startFrom: (lastShown: number, current: number) => number,
) => {
  const dayjs = useDayjs();
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );

  const now = shallowRef(dayjs());
  const shownMs = shallowRef(now.value.valueOf());
  const shownNow = computed(() => dayjs(shownMs.value));
  const catchingUp = ref(false);

  let timer: ReturnType<typeof setInterval> | undefined;
  // Bumped to cancel the current run.
  let runId = 0;

  const stopCatchUp = () => {
    runId++;
    catchingUp.value = false;
  };

  const catchUp = async (from: number, to: number) => {
    const id = ++runId;

    catchingUp.value = true;
    shownMs.value = from;
    await promiseTimeout(START_DELAY_MS);

    if (id !== runId) return;

    await transition(shownMs, from, to, {
      duration: catchUpDuration(to - from),
      easing: TransitionPresets.easeInOutCubic,
      abort: () => id !== runId,
    });

    if (id !== runId) return;

    // Make up the moments that passed during the run itself.
    stopCatchUp();
    tick();
  };

  const tick = () => {
    // Background tabs still run timers, which would move the time unseen.
    if (document.hidden) return;

    now.value = dayjs();

    if (catchingUp.value) return;

    const lastShown = shownMs.value;
    const current = now.value.valueOf();

    if (
      current - lastShown > CATCH_UP_AFTER_MS &&
      !prefersReducedMotion.value
    ) {
      void catchUp(startFrom(lastShown, current), current);
    } else {
      shownMs.value = current;
    }
  };

  const onVisibilityChange = () => {
    // Leaving mid-run keeps the shown time where it is, so the next return
    // carries on from there.
    stopCatchUp();
    tick();
  };

  // Skips the reduced motion check, since the button asks for the animation.
  const replayCatchUp = () => {
    stopCatchUp();
    now.value = dayjs();

    const current = now.value.valueOf();

    void catchUp(startFrom(current - DEV_AWAY_MS, current), current);
  };

  onMounted(() => {
    if (import.meta.dev) {
      window.addEventListener(DEV_CATCH_UP_EVENT, replayCatchUp);
    }

    timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);
  });

  onBeforeUnmount(() => {
    if (import.meta.dev) {
      window.removeEventListener(DEV_CATCH_UP_EVENT, replayCatchUp);
    }

    clearInterval(timer);
    stopCatchUp();
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  return {
    /** The real time, for text that should update at once. */
    now,
    /** The time to display, which lags behind `now` while catching up. */
    shownNow,
    /** True while `shownNow` is running forward. */
    catchingUp,
  };
};
