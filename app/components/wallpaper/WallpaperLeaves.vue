<script setup lang="ts">
// Spring petals and autumn leaves fall the same way, so they share this
// component and differ only in shape, size, color and pace.
const props = defineProps<{
  variant: "petals" | "leaves";
}>();

type Leaf = {
  // Fractions of the canvas, so leaves stay spread out when it resizes.
  x: number;
  y: number;
  size: number;
  speed: number;
  sway: number;
  phase: number;
  spin: number;
  color: string;
  opacity: number;
};

const VARIANTS = {
  petals: {
    colors: ["#fbcfe8", "#f9a8d4", "#fce7f3", "#fff1f2"],
    minSize: 3,
    sizeRange: 3,
    minSpeed: 12,
    // Width as a fraction of length.
    breadth: 0.75,
  },
  leaves: {
    colors: ["#d97706", "#b45309", "#c2410c", "#ca8a04"],
    minSize: 5,
    sizeRange: 4,
    minSpeed: 16,
    breadth: 0.5,
  },
};

const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
const style = VARIANTS[props.variant];

const createLeaf = (): Leaf => {
  // Bigger leaves look closer, so they also fall faster and show up more.
  const depth = Math.random();

  return {
    x: Math.random(),
    y: Math.random(),
    size: style.minSize + depth * style.sizeRange,
    speed: (style.minSpeed + depth * 18) * (0.7 + Math.random() * 0.6),
    sway: 20 + Math.random() * 30,
    phase: Math.random() * Math.PI * 2,
    // Radians per second, in either direction.
    spin: (0.2 + Math.random() * 0.4) * (Math.random() < 0.5 ? -1 : 1),
    color: style.colors[Math.floor(Math.random() * style.colors.length)]!,
    opacity: 0.35 + depth * 0.35,
  };
};

useParticleCanvas(canvas, {
  pixelsPerParticle: 60_000,
  maxParticles: 36,
  create: createLeaf,
  draw: (leaf, { context, width, height, seconds, timestamp }) => {
    const breeze = 1 + 0.35 * Math.sin(timestamp / 2300 + leaf.phase * 3);
    leaf.y += (leaf.speed * breeze * seconds) / height;

    // Start and finish just out of view, so leaves never pop in or out.
    const margin = leaf.size / height;
    if (leaf.y > 1 + margin) {
      leaf.y = -margin;
      leaf.x = Math.random();
    }

    const { size, phase } = leaf;
    const sway = Math.sin(timestamp / 2000 + phase) * leaf.sway;
    context.translate(leaf.x * width + sway, leaf.y * height);
    context.rotate(phase + (timestamp / 1000) * leaf.spin);
    // Narrowing and widening reads as tumbling. It never gets to zero, where
    // the leaf would blink out for a frame.
    context.scale(
      1,
      0.35 + 0.65 * Math.abs(Math.cos(timestamp / 1400 + phase)),
    );

    context.fillStyle = leaf.color;
    context.globalAlpha = leaf.opacity;
    context.beginPath();
    // Curve control points sit at twice the breadth the curve itself reaches.
    const bulge = size * style.breadth * 2;
    context.moveTo(-size, 0);
    if (props.variant === "petals") {
      // Pointed at the stem and rounded at the tip.
      context.bezierCurveTo(-size / 2, -bulge, size, -bulge, size, 0);
      context.bezierCurveTo(size, bulge, -size / 2, bulge, -size, 0);
    } else {
      context.quadraticCurveTo(0, -bulge, size, 0);
      context.quadraticCurveTo(0, bulge, -size, 0);
    }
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
