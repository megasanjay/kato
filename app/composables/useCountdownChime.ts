// Plays a soft chime when a countdown reaches its date while Kato is open.
import type { Dayjs } from "dayjs";

// Background tabs can tick as rarely as once a minute, so allow for that. Any
// later and the computer was probably asleep, so the moment has passed.
const MAX_LATE_MS = 90_000;

const LAST_CHIME_KEY = "kato-last-countdown-chime";

// Kato is a new tab page, so several copies are often open. The first tab to
// claim a target time plays the chime, and the others stay quiet.
const claimChime = async (targetMs: number) => {
  const claim = () => {
    try {
      if (Number(localStorage.getItem(LAST_CHIME_KEY)) >= targetMs) {
        return false;
      }

      localStorage.setItem(LAST_CHIME_KEY, String(targetMs));
    } catch {
      // Storage blocked: a repeated chime is better than none.
    }

    return true;
  };

  // The lock stops two tabs claiming at once. It only exists on HTTPS and
  // localhost.
  return navigator.locks
    ? navigator.locks.request(LAST_CHIME_KEY, claim)
    : claim();
};

/** Plays the chime for a target time, unless another tab already has. */
export const playCountdownChime = async (targetMs: number) => {
  let ctx: AudioContext | undefined;

  try {
    ctx = new AudioContext();

    // Browsers can block sound until the page has been clicked, which leaves
    // resume() pending. Give up then, so the chime doesn't play at a later
    // click and another tab can still claim it.
    await Promise.race([
      ctx.resume(),
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);

    if (ctx.state === "running" && (await claimChime(targetMs))) {
      const start = ctx.currentTime + 0.05;

      // C5, E5 and G5: a rising major chord with a slow, bell-like fade.
      for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const at = start + index * 0.35;

        osc.connect(gain).connect(ctx.destination);
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.1, at + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.5);
        osc.start(at);
        osc.stop(at + 2.5);
      }

      await new Promise((resolve) => setTimeout(resolve, 3500));
    }
  } catch {
    // Audio unavailable: skip the sound.
  } finally {
    void ctx?.close().catch(() => {});
  }
};

/** Chimes when `now` ticks past a countdown's next date, including repeats. */
export const useCountdownChime = (
  countdowns: Ref<SchedulableCountdown[]>,
  now: Ref<Dayjs | null>,
) => {
  watch(now, (current, previous) => {
    if (!current || !previous) return;

    const currentMs = current.valueOf();
    const previousMs = previous.valueOf();

    // Looking ahead from the previous tick, as a repeating countdown has
    // already moved on to its next date by the current one.
    const reached = countdowns.value
      .map((countdown) =>
        getCountdownNextTarget(countdown, previousMs).getTime(),
      )
      .filter(
        (target) =>
          target > previousMs &&
          target <= currentMs &&
          currentMs - target <= MAX_LATE_MS,
      );

    // Countdowns that finish together share one chime.
    if (reached.length > 0) void playCountdownChime(Math.max(...reached));
  });
};
