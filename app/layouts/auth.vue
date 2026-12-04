<!-- Auth-focused layout with a branded background and home navigation shortcut. -->
<template>
  <div class="overlay relative flex min-h-dvh items-center justify-center">
    <div class="gradient" />

    <UButton
      icon="i-heroicons-home"
      label="Home"
      to="/"
      color="neutral"
      variant="outline"
      class="absolute top-5"
    />

    <slot />
  </div>
</template>

<style scoped>
.gradient {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(
    50% 50% at 50% 50%,
    rgb(var(--auth-color-primary-500) / 0.25) 0,
    #fff 100%
  );
}

.overlay {
  background-size: 100px 100px;
  background-image:
    linear-gradient(
      to right,
      rgb(var(--auth-color-gray-200)) 0.5px,
      transparent 0.5px
    ),
    linear-gradient(
      to bottom,
      rgb(var(--auth-color-gray-200)) 0.5px,
      transparent 0.5px
    );
}
</style>
