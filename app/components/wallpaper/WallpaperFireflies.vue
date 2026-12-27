<script setup lang="ts">
type Firefly = {
  // Fractions of the canvas, so fireflies stay spread out when it resizes.
  x: number;
  y: number;
  radius: number;
  roam: number;
  pace: number;
  phase: number;
  opacity: number;
};

// The glow's radius relative to the bright centre.
const GLOW_SCALE = 6;

const canvas = useTemplateRef<HTMLCanvasElement>("canvas");

const createFirefly = (): Firefly => ({
  x: Math.random(),
  // Weighted towards the bottom, since fireflies keep near the ground.
  y: 1 - Math.random() ** 1.5 * 0.85,
  radius: 1 + Math.random() * 0.8,
  roam: 30 + Math.random() * 50,
  pace: 0.7 + Math.random() * 0.6,
  phase: Math.random() * Math.PI * 2,
  opacity: 0.25 + Math.random() * 0.2,
});

useParticleCanvas(canvas, {
  pixelsPerParticle: 60_000,
  maxParticles: 32,
  create: createFirefly,
  draw: (firefly, { context, width, height, timestamp }) => {
    const { radius, roam, phase } = firefly;
    const time = (timestamp / 1000) * firefly.pace;

    // Sines at unrelated rates make a wandering path that doesn't visibly loop.
    const x =
      firefly.x * width +
      roam *
        (Math.sin(time * 0.31 + phase) + Math.sin(time * 0.17 + phase * 2));
    const y =
      firefly.y * height +
      roam * 0.6 * (Math.cos(time * 0.23 + phase) + Math.sin(time * 0.13));

    // Squared, so each one spends longer dim than lit.
    const pulse = ((1 + Math.sin(time * 1.1 + phase * 3)) / 2) ** 2;
    const glow = radius * GLOW_SCALE;

    context.translate(x, y);
    context.globalAlpha = firefly.opacity * pulse;
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, glow);
    gradient.addColorStop(0, "rgba(254, 249, 195, 1)");
    gradient.addColorStop(1 / GLOW_SCALE, "rgba(253, 224, 71, 0.7)");
    gradient.addColorStop(1, "rgba(253, 224, 71, 0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(0, 0, glow, 0, Math.PI * 2);
    context.fill();
  },
});
</script>

<template>
  <canvas
    ref="canvas"
    class="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  />
</template>
