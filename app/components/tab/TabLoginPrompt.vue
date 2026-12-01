<template>
  <p class="text-fg/60 text-sm leading-relaxed">
    This feature is only available to logged-in users. <br />
    Please
    <NuxtLink
      to="/login"
      class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
      >log in</NuxtLink
    >
    or
    <NuxtLink
      to="/signup"
      class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
      >sign up</NuxtLink
    >
    for access to this feature!
  </p>
</template>
