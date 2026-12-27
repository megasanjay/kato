<script setup lang="ts">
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

const canvas = useTemplateRef<HTMLCanvasElement>("canvas");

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

useParticleCanvas(canvas, {
  pixelsPerParticle: 28_000,
  maxParticles: 80,
  create: createFlake,
  draw: (flake, { context, width, height, seconds, timestamp }) => {
    // Each flake eases between 65% and 135% of its own speed, as if in a breeze.
    const breeze = 1 + 0.35 * Math.sin(timestamp / 2300 + flake.phase * 3);
    flake.y += (flake.speed * breeze * seconds) / height;

    // Start and finish just out of view, so flakes never pop in or out.
    const margin = flake.radius / height;
    if (flake.y > 1 + margin) {
      flake.y = -margin;
      flake.x = Math.random();
    }

    const sway = Math.sin(timestamp / 1600 + flake.phase) * flake.sway;
    context.fillStyle = "#fff";
    context.globalAlpha = flake.opacity;
    context.beginPath();
    context.arc(
      flake.x * width + sway,
      flake.y * height,
      flake.radius,
      0,
      Math.PI * 2,
    );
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
