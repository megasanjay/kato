// Shared by the seasonal wallpaper effects. Everything is drawn on one canvas
// rather than as animated elements, so the browser has a single layer to
// composite however many particles there are.
import { useElementSize, useRafFn } from "@vueuse/core";

type Frame = {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds since the last frame. */
  seconds: number;
  /** Milliseconds, for driving sways and pulses. */
  timestamp: number;
};

type ParticleOptions<T> = {
  /** Screen area per particle, so phones don't look crowded. */
  pixelsPerParticle: number;
  maxParticles: number;
  create: () => T;
  /** Moves and draws one particle. Canvas state is restored after each call. */
  draw: (particle: T, frame: Frame) => void;
};

/** Animates particles on a canvas, matching its size and pixel density. */
export const useParticleCanvas = <T>(
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  { pixelsPerParticle, maxParticles, create, draw }: ParticleOptions<T>,
) => {
  const { width, height } = useElementSize(canvas);
  let particles: T[] = [];

  watch([width, height], ([w, h]) => {
    if (!canvas.value) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.value.width = Math.round(w * ratio);
    canvas.value.height = Math.round(h * ratio);
    // Resizing a canvas resets its context, so the scale is set again each time.
    canvas.value.getContext("2d")?.scale(ratio, ratio);

    const count = Math.min(
      maxParticles,
      Math.round((w * h) / pixelsPerParticle),
    );
    particles = Array.from(
      { length: count },
      (_, i) => particles[i] ?? create(),
    );
  });

  useRafFn(({ delta, timestamp }) => {
    const context = canvas.value?.getContext("2d");
    if (!context || !width.value || !height.value) return;

    const frame: Frame = {
      context,
      width: width.value,
      height: height.value,
      // Frames stop in background tabs; the cap avoids a jump on coming back.
      seconds: Math.min(delta, 100) / 1000,
      timestamp,
    };
    context.clearRect(0, 0, frame.width, frame.height);

    for (const particle of particles) {
      context.save();
      draw(particle, frame);
      context.restore();
    }
  });
};
