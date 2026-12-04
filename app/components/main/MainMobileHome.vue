<script setup lang="ts">
import { useEventListener, useLocalStorage } from "@vueuse/core";

// Phone layout for the home page: clock up top, then a reduced set of tabs
// laid side by side in a scroll-snap strip that you swipe through. The
// last-viewed tab is kept on this device only, so browsing on a phone doesn't
// change which tab the desktop opens on (that one is saved to the server).
const tabs = [
  { label: "To Do", value: "todo", icon: "i-lucide-list-check" },
  { label: "Habits", value: "habits", icon: "i-lucide-calendar-check" },
  { label: "Countdown", value: "countdown", icon: "basil:timer-solid" },
  { label: "RSS", value: "rss", icon: "i-lucide-rss" },
] as const;

type MobileTab = (typeof tabs)[number]["value"];

// initOnMounted keeps the server and first client render on the default tab.
const activeTab = useLocalStorage<MobileTab>("kato-mobile-tab", "todo", {
  initOnMounted: true,
});

const activeIndex = computed(() =>
  Math.max(
    0,
    tabs.findIndex((tab) => tab.value === activeTab.value),
  ),
);

const strip = useTemplateRef<HTMLElement>("strip");

const scrollToTab = (index: number, behavior: ScrollBehavior = "smooth") => {
  strip.value?.scrollTo({
    left: index * strip.value.clientWidth,
    behavior,
  });
};

// Follow the swipe so the tab bar highlights whichever panel is mostly in view.
const onScroll = () => {
  const el = strip.value;

  if (!el || el.clientWidth === 0) {
    return;
  }

  const index = Math.round(el.scrollLeft / el.clientWidth);
  const tab = tabs[Math.min(Math.max(index, 0), tabs.length - 1)];

  if (tab && tab.value !== activeTab.value) {
    activeTab.value = tab.value;
  }
};

// The clock reads the current time, so render it after mount to avoid an SSR
// mismatch (same as the desktop layout).
const mounted = ref(false);

onMounted(() => {
  mounted.value = true;
  scrollToTab(activeIndex.value, "instant");
});

// Rotation changes the panel width; snap back onto the current panel.
useEventListener("resize", () => scrollToTab(activeIndex.value, "instant"));
</script>

<template>
  <div
    class="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[max(env(safe-area-inset-bottom),0.75rem)]"
  >
    <header class="flex justify-end px-3 pt-2">
      <div class="wallpaper-vignette [--vignette-spread-x:1rem]">
        <MainMobileMenu />
      </div>
    </header>

    <div class="flex flex-col items-center gap-6 px-6 pb-6">
      <Transition name="fast-fade-blur" appear mode="out-in">
        <MainTimeFrame v-if="mounted" compact />

        <div v-else class="h-[6.5rem]" />
      </Transition>

      <div
        class="wallpaper-vignette w-full [--vignette-spread-y:1rem] [text-shadow:0_1px_2px_var(--wallpaper-shadow)]"
      >
        <MainStaticCountdown align="start" />
      </div>
    </div>

    <div
      class="mobile-panel mx-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl"
    >
      <div
        ref="strip"
        class="strip flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        @scroll.passive="onScroll"
      >
        <section
          v-for="tab in tabs"
          :key="tab.value"
          :aria-label="tab.label"
          class="w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain p-4"
        >
          <TabToDo v-if="tab.value === 'todo'" />

          <TabHabits v-else-if="tab.value === 'habits'" stacked />

          <TabCountdown v-else-if="tab.value === 'countdown'" add-only />

          <TabRss v-else-if="tab.value === 'rss'" />
        </section>
      </div>

      <nav class="border-fg/10 flex border-t" aria-label="Tabs">
        <button
          v-for="(tab, index) in tabs"
          :key="tab.value"
          type="button"
          :aria-pressed="activeIndex === index"
          class="flex flex-1 cursor-pointer flex-col items-center gap-0.5 py-2.5 text-[11px] transition-colors"
          :class="activeIndex === index ? 'text-fg/90' : 'text-fg/45'"
          @click="scrollToTab(index)"
        >
          <UIcon :name="tab.icon" class="size-5" />
          {{ tab.label }}
        </button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
/* Frosted panel in the wallpaper's light/dark tint keeps the tabs legible. */
.mobile-panel {
  background: var(--wallpaper-vignette);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  text-shadow: 0 1px 2px var(--wallpaper-shadow);
}

.strip {
  scrollbar-width: none;
}

.strip::-webkit-scrollbar {
  display: none;
}
</style>
