<script setup lang="ts">
// Drawn on one canvas rather than as animated elements, so the browser has a
// single layer to composite however many flakes there are.
import { useElementSize, useRafFn } from "@vueuse/core";

type Flake = {
  // Fractions of the canvas, so flakes stay spread out when it resizes.
  x: number;
  y: number;
  radius: number;
  speed: number;
  sway: number;
  phase: number;
  opacity: number;
};

// Scales with the screen area, so phones don't look like a blizzard.
const PIXELS_PER_FLAKE = 28_000;
const MAX_FLAKES = 80;

const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const { width, height } = useElementSize(canvas);

const createFlake = (): Flake => {
  // Bigger flakes look closer, so they also fall faster and show up more.
  const depth = Math.random();

  return {
    x: Math.random(),
    y: Math.random(),
    radius: 0.8 + depth * 1.4,
    // Varied apart from size too, so flakes alike in size still drift apart.
    speed: (10 + depth * 20) * (0.6 + Math.random() * 0.9),
    sway: 10 + Math.random() * 16,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.15 + depth * 0.3,
  };
};

let flakes: Flake[] = [];

watch([width, height], ([w, h]) => {
  if (!canvas.value) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.value.width = Math.round(w * ratio);
  canvas.value.height = Math.round(h * ratio);
  // Resizing a canvas resets its context, so the scale is set again each time.
  const context = canvas.value.getContext("2d");
  context?.scale(ratio, ratio);
  if (context) context.fillStyle = "#fff";

  const count = Math.min(MAX_FLAKES, Math.round((w * h) / PIXELS_PER_FLAKE));
  flakes = Array.from({ length: count }, (_, i) => flakes[i] ?? createFlake());
});

useRafFn(({ delta, timestamp }) => {
  const context = canvas.value?.getContext("2d");
  if (!context || !width.value || !height.value) return;

  // Frames stop in background tabs; the cap avoids a jump on coming back.
  const seconds = Math.min(delta, 100) / 1000;
  context.clearRect(0, 0, width.value, height.value);

  for (const flake of flakes) {
    // Each flake eases between 65% and 135% of its own speed, as if in a breeze.
    const breeze = 1 + 0.35 * Math.sin(timestamp / 2300 + flake.phase * 3);
    flake.y += (flake.speed * breeze * seconds) / height.value;

    // Start and finish just out of view, so flakes never pop in or out.
    const margin = flake.radius / height.value;
    if (flake.y > 1 + margin) {
      flake.y = -margin;
      flake.x = Math.random();
    }

    const sway = Math.sin(timestamp / 1600 + flake.phase) * flake.sway;
    context.globalAlpha = flake.opacity;
    context.beginPath();
    context.arc(
      flake.x * width.value + sway,
      flake.y * height.value,
      flake.radius,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
});
</script>

<template>
  <canvas
    ref="canvas"
    class="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  />
</template>
