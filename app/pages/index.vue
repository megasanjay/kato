<script setup lang="ts">
const { siteUrl } = useRuntimeConfig().public;

useSeoMeta({
  title: "Kato",
  description: SITE_DESCRIPTION,
});

// Structured data so search engines understand what Kato is.
useHead({
  script: [
    {
      key: "ld-json-website",
      type: "application/ld+json",
      innerHTML: JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          url: `${siteUrl}/`,
          description: SITE_DESCRIPTION,
        },
        {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: SITE_NAME,
          url: `${siteUrl}/`,
          description: SITE_DESCRIPTION,
          applicationCategory: "ProductivityApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires JavaScript",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: [
            "Custom new tab page",
            "Calming wallpaper",
            "Clock",
            "Todo list",
            "Habit tracker",
            "Notes",
            "Pomodoro timer",
            "Countdowns",
            "RSS feed reader",
          ],
        },
      ]),
    },
  ],
});

const mounted = ref(false);
const isMobile = useIsMobile();
const { enabled: minimal } = useMinimalMode();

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
  <div class="h-full w-full">
    <!-- The visible UI renders after mount; this gives crawlers and screen
         readers a server-rendered summary of the page. -->
    <div class="sr-only">
      <h1>Kato: a calm new tab page</h1>
      <p>{{ SITE_DESCRIPTION }}</p>
      <NuxtLink to="/about"
        >About Kato and how to set it as your new tab</NuxtLink
      >
    </div>

    <DevOnly>
      <DevButtons />
    </DevOnly>

    <!-- Phones get a reduced, swipeable layout built from the same tabs. -->
    <MainMobileHome v-if="isMobile" />

    <div v-else class="parent flex h-full w-full">
      <Transition name="fast-fade-blur" appear mode="out-in">
        <div
          v-if="mounted"
          class="top-left flex flex-col items-start justify-start"
        >
          <!-- Minimal mode frees the space below, so the clock grows into it.
               Scaled rather than resized, so the text doesn't rewrap midway. -->
          <MainTimeFrame
            class="origin-top-left transition-transform duration-500 ease-out motion-reduce:transition-none"
            :class="{ 'scale-140': minimal }"
          />
        </div>
      </Transition>

      <Transition name="fast-fade-blur" appear mode="out-in">
        <div v-show="!minimal" class="top-right">
          <MainRotatingTabs
            class="home-rise dim-until-hover [--rise-delay:240ms]"
          />
        </div>
      </Transition>

      <Transition name="fast-fade-blur" appear mode="out-in">
        <!-- Minimal mode hides the tabs (toggled from the buttons on the right). -->
        <div v-show="!minimal" class="bottom-left">
          <div
            class="wallpaper-vignette home-rise dim-until-hover w-full max-w-lg [--rise-delay:320ms]"
          >
            <MainTabs />
          </div>
        </div>
      </Transition>

      <Transition name="fast-fade-blur" appear mode="out-in">
        <div class="bottom-right flex flex-col items-end justify-end gap-2">
          <div
            class="wallpaper-vignette home-rise dim-until-hover flex flex-col items-end gap-2 [--rise-delay:400ms]"
          >
            <MainStaticCountdown />

            <MainNavigationButtons />
          </div>
        </div>
      </Transition>
    </div>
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

.top-right,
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
}
.bottom-right {
  grid-area: 7 / 8 / 12 / 12;
}

/* Short windows need the room for the affirmation under the clock. Both corners
   move so they stay level, and 2.75rem keeps the tab buttons, which hang below
   the panel, off the window's edge. */
@media (max-height: 50rem) {
  .bottom-left,
  .bottom-right {
    position: relative;
    top: max(0px, 100vh / 12 - 2.75rem);
  }
}

.top-left {
  grid-area: 2 / 2 / 7 / 7;
}
.top-right {
  grid-area: 2 / 7 / 7 / 12;
  min-width: 0;
  min-height: 0;
}
</style>
