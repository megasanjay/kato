<script setup lang="ts">
import {
  useElementHover,
  useIntervalFn,
  usePreferredReducedMotion,
} from "@vueuse/core";
import type { TabItem } from "~/components/tab/TabWrapper.vue";

const tabs: TabItem[] = [
  { label: "To Do", value: "todo", icon: "i-lucide-list-check" },
  { label: "Habits", value: "habits", icon: "i-lucide-calendar-check" },
  { label: "Countdown", value: "countdown", icon: "basil:timer-solid" },
];

const ROTATE_MS = 15_000;

const activeTab = ref("todo");

const panel = useTemplateRef<HTMLElement>("panel");
const hovered = useElementHover(panel);
const reducedMotion = usePreferredReducedMotion();
const { enabled: minimal } = useMinimalMode();
const { loggedIn } = useUserSession();

// Someone typing, using the keyboard or in a modal opened from a tab isn't
// necessarily hovering. `:focus-visible` rather than `:focus`, so a mouse click
// on a habit doesn't stop the rotation until something else is clicked.
const isInUse = () =>
  !!panel.value?.querySelector(":focus-visible") ||
  !!document.querySelector("[role='dialog']");

const showNextTab = () => {
  if (isInUse()) return;

  const index = tabs.findIndex((tab) => tab.value === activeTab.value);
  activeTab.value = tabs[(index + 1) % tabs.length]!.value;
};

const { pause, resume } = useIntervalFn(showNextTab, ROTATE_MS, {
  immediate: false,
});

const paused = computed(
  () =>
    // Logged out, every tab shows the same login prompt.
    !loggedIn.value ||
    hovered.value ||
    minimal.value ||
    reducedMotion.value === "reduce",
);

// Resuming starts a full interval, so a tab picked by hand stays up for a while.
onMounted(() => {
  watch(paused, (value) => (value ? pause() : resume()), { immediate: true });
});
</script>

<template>
  <div ref="panel" class="wallpaper-vignette ml-auto w-full max-w-md">
    <TabWrapper v-model="activeTab" :items="tabs" bar="top">
      <!-- The tabs stay mounted and share one grid cell, so rotating
           crossfades them without refetching or losing half-typed text. -->
      <div
        class="grid grid-cols-1 items-start"
        :class="{ 'text-right': !loggedIn }"
      >
        <Transition name="fast-fade-blur">
          <div
            v-show="activeTab === 'todo'"
            class="col-start-1 row-start-1 min-w-0"
          >
            <TabToDo />
          </div>
        </Transition>

        <Transition name="fast-fade-blur">
          <div
            v-show="activeTab === 'habits'"
            class="col-start-1 row-start-1 min-w-0"
          >
            <TabHabits />
          </div>
        </Transition>

        <Transition name="fast-fade-blur">
          <div
            v-show="activeTab === 'countdown'"
            class="col-start-1 row-start-1 min-w-0"
          >
            <TabCountdown />
          </div>
        </Transition>
      </div>
    </TabWrapper>
  </div>
</template>
