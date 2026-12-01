<script setup lang="ts">
// Landing page that fades in the time-focused home experience.
useSeoMeta({
  title: "Kato",
});

const mounted = ref(false);

const toast = useToast();
const { loggedIn } = useUserSession();

// Nudge logged-in users without two-factor auth on every homepage visit
// (skipped in development so it doesn't get in the way).
async function remindAboutTwoFactor() {
  if (import.meta.dev || !loggedIn.value) {
    return;
  }

  const user = await $fetch("/api/user").catch(() => null);

  if (!user || user.totpEnabled) {
    return;
  }

  toast.add({
    id: "two-factor-reminder",
    title: "Two-factor authentication is off",
    description:
      "Set it up from your profile. Without it you can't reset a forgotten password.",
    icon: "material-symbols:shield-lock-outline",
    color: "warning",
    duration: 10000,
    actions: [
      {
        label: "Set up",
        color: "neutral",
        variant: "outline",
        to: "/profile",
      },
    ],
  });
}

onMounted(() => {
  mounted.value = true;
  remindAboutTwoFactor();
});

onBeforeUnmount(() => {
  mounted.value = false;
});
</script>

<template>
  <div class="parent flex h-full w-full">
    <Transition name="fast-fade-blur" appear mode="out-in">
      <div
        v-if="mounted"
        class="top-center flex flex-col items-center justify-center"
      >
        <MainTimeFrame />

        <!-- <MainAffirmations /> -->
      </div>
    </Transition>

    <Transition name="fast-fade-blur" appear mode="out-in">
      <div class="bottom-left">
        <div class="wallpaper-vignette">
          <MainTabs />
        </div>
      </div>
    </Transition>

    <Transition name="fast-fade-blur" appear mode="out-in">
      <div class="bottom-right flex flex-col items-end justify-end gap-2">
        <div class="wallpaper-vignette flex flex-col items-end gap-2">
          <MainStaticCountdown />

          <MainNavigationButtons />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style lang="css" scoped>
.parent {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-template-rows: repeat(12, 1fr);
  grid-column-gap: 0px;
  grid-row-gap: 0px;
}

.bottom-left,
.bottom-right {
  /* Keeps translucent text legible on bright wallpapers. */
  text-shadow: 0 1px 2px var(--wallpaper-shadow);
}

.bottom-left {
  grid-area: 7 / 2 / 12 / 7;
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  min-height: 0;
  /* border: 1px solid; */
}
.bottom-right {
  grid-area: 7 / 8 / 12 / 12;
}
.top-center {
  grid-area: 2 / 3 / 5 / 11;
}
</style>
