import { useMediaQuery } from "@vueuse/core";

// Longer than any normal gap between ticks, so only a hidden tab or a sleeping
// computer sets off a catch-up.
const CATCH_UP_AFTER_MS = 5000;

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
  const shownNow = shallowRef(now.value);
  const catchingUp = ref(false);

  let timer: ReturnType<typeof setInterval> | undefined;
  let frameId: number | undefined;

  const stopCatchUp = () => {
    if (frameId !== undefined) cancelAnimationFrame(frameId);
    frameId = undefined;
    catchingUp.value = false;
  };

  const catchUp = (from: number, to: number) => {
    const gap = to - from;
    const duration = Math.min(Math.max((gap / 60_000) * 100, 400), 1200);
    const startedAt = performance.now();

    const step = () => {
      const elapsed = Math.min((performance.now() - startedAt) / duration, 1);
      const eased = 1 - (1 - elapsed) ** 3;

      shownNow.value = dayjs(from + gap * eased);

      if (elapsed < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        stopCatchUp();
      }
    };

    catchingUp.value = true;
    step();
  };

  const tick = () => {
    // Background tabs still run timers, which would move the time unseen.
    if (document.hidden) return;

    now.value = dayjs();

    if (catchingUp.value) return;

    const lastShown = shownNow.value.valueOf();
    const current = now.value.valueOf();

    if (
      current - lastShown > CATCH_UP_AFTER_MS &&
      !prefersReducedMotion.value
    ) {
      catchUp(startFrom(lastShown, current), current);
    } else {
      shownNow.value = now.value;
    }
  };

  const onVisibilityChange = () => {
    // Leaving mid-run keeps the shown time where it is, so the next return
    // carries on from there.
    stopCatchUp();
    tick();
  };

  onMounted(() => {
    timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);
  });

  onBeforeUnmount(() => {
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
