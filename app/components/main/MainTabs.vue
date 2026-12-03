<script setup lang="ts">
import type { TabItem } from "~/components/tab/TabWrapper.vue";

const tabs: TabItem[] = [
  { label: "To Do", value: "todo", icon: "i-lucide-list-check" },
  { label: "Habits", value: "habits", icon: "i-lucide-calendar-check" },
  { label: "Pomodoro", value: "pomodoro", icon: "mdi:food-apple" },
  { label: "Notes", value: "notes", icon: "glyphs:note-pad-1-bold" },
  { label: "Countdown", value: "countdown", icon: "basil:timer-solid" },
  { label: "RSS Feed", value: "rss", icon: "i-lucide-rss" },
];
const activeTab = ref("todo");

// Tab title countdown and finish alerts, even when the Pomodoro tab is closed.
usePomodoroAlerts();

const { data, error } = await useFetch("/api/tab", {
  method: "GET",
});

if (error.value) {
  console.error("Error fetching initial tab:", error.value);
}

if (data.value) {
  console.log("Initial tab fetched successfully:", data.value);

  if (data.value?.currentTab) {
    activeTab.value = data.value.currentTab;
  }
}

watch(activeTab, (newVal) => {
  console.log("Active tab changed to:", newVal);

  $fetch("/api/tab", {
    method: "POST",
    body: {
      name: newVal,
    },
  })
    .then(() => {
      console.log("Tab change logged successfully");
    })
    .catch((error) => {
      console.error("Error logging tab change:", error);
    });
});
</script>

<template>
  <TabWrapper v-model="activeTab" :items="tabs">
    <Transition name="fast-fade-blur" appear mode="out-in">
      <div v-if="activeTab === 'todo'" class="pt-1">
        <TabToDo />
      </div>

      <div v-else-if="activeTab === 'habits'" class="pt-1">
        <TabHabits />
      </div>

      <div v-else-if="activeTab === 'pomodoro'" class="pt-1">
        <TabPomodoro />
      </div>

      <div v-else-if="activeTab === 'notes'" class="pt-1">
        <TabNotes />
      </div>

      <div v-else-if="activeTab === 'countdown'" class="pt-1">
        <TabCountdown />
      </div>

      <div v-else-if="activeTab === 'rss'" class="pt-1">
        <TabRss />
      </div>
    </Transition>
  </TabWrapper>
</template>
