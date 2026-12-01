<template>
  <div class="flex h-full items-center justify-center px-4">
    <div
      class="bg-default/90 ring-default w-full max-w-sm rounded-2xl p-8 text-center shadow-2xl ring backdrop-blur-xl"
    >
      <p class="text-muted text-sm font-medium tracking-wide uppercase">404</p>

      <h1
        class="text-highlighted font-display mt-2 text-2xl font-semibold tracking-tight"
      >
        Page not found
      </h1>

      <p class="text-muted mt-2 text-sm">
        The page you're looking for doesn't exist.
      </p>

      <UButton to="/" label="Back to Kato" color="neutral" class="mt-6" />
    </div>
  </div>
</template>
