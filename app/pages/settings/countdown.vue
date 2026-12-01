<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
  layout: "settings",
});

useSeoMeta({
  title: "Countdown Settings",
});

type Settings = {
  intervalName: StaticCountdownInterval;
  displayStyle: StaticCountdownStyle;
};

const INTERVAL_OPTIONS: {
  value: StaticCountdownInterval;
  label: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "hour",
    label: "Hour",
    description: "The current hour, minute by minute.",
    icon: "material-symbols:timer-outline",
  },
  {
    value: "day",
    label: "Day",
    description: "Midnight to midnight, hour by hour.",
    icon: "material-symbols:sunny-outline",
  },
  {
    value: "workday",
    label: "Workday",
    description: "9 AM to 5 PM on weekdays, then time until the next one.",
    icon: "material-symbols:work-outline",
  },
  {
    value: "week",
    label: "Week",
    description: "Monday to Sunday, day by day.",
    icon: "material-symbols:view-week-outline",
  },
  {
    value: "month",
    label: "Month",
    description: "Every day of this month, however long it is.",
    icon: "material-symbols:calendar-month-outline",
  },
  {
    value: "year",
    label: "Year",
    description: "Every day of the year, leap days included.",
    icon: "material-symbols:calendar-today-outline",
  },
];

const STYLE_OPTIONS: {
  value: StaticCountdownStyle;
  label: string;
  description: string;
}[] = [
  {
    value: "dots",
    label: "Dots",
    description: "One dot per minute, hour or day.",
  },
  {
    value: "bar",
    label: "Bar",
    description: "A single smooth progress bar.",
  },
];

const toast = useToast();
const now = useNow();

const { data, error, status } = await useFetch<Settings>(
  "/api/static-countdown",
  { key: "static-countdown" },
);

if (error.value) {
  toast.add({
    title: "Unable to load countdown settings",
    description:
      error.value.data?.message ||
      "An error occurred while loading countdown settings.",
    color: "error",
  });
}

const interval = computed(() =>
  normalizeStaticCountdownInterval(data.value?.intervalName),
);
const displayStyle = computed(() =>
  normalizeStaticCountdownStyle(data.value?.displayStyle),
);

const progressFor = (value: StaticCountdownInterval) =>
  now.value ? getCountdownProgress(value, now.value) : null;

const preview = computed(() => progressFor(interval.value));

const save = async (patch: Partial<Settings>) => {
  const previous = data.value;

  if (!previous) return;

  // Apply right away so the preview and home page respond instantly.
  data.value = { ...previous, ...patch };

  try {
    data.value = await $fetch<Settings>("/api/static-countdown", {
      method: "PATCH",
      body: patch,
    });
  } catch (cause: unknown) {
    data.value = previous;

    const message =
      cause && typeof cause === "object" && "data" in cause
        ? (cause as { data?: { message?: string } }).data?.message
        : undefined;

    toast.add({
      title: "Update failed",
      description: message || "Could not update your countdown settings.",
      color: "error",
    });
  }
};

const selectInterval = (value: StaticCountdownInterval) => {
  if (value !== interval.value) save({ intervalName: value });
};

const selectStyle = (value: StaticCountdownStyle) => {
  if (value !== displayStyle.value) save({ displayStyle: value });
};
</script>

<template>
  <div class="space-y-8">
    <UPageHeader
      title="Countdown"
      description="Choose what the countdown on your home page tracks and how it looks. Changes save automatically."
    />

    <USkeleton
      v-if="status === 'pending' && !data"
      class="h-40 w-full rounded-xl"
    />

    <template v-else>
      <!-- Live preview -->
      <UCard
        :ui="{
          root: 'overflow-hidden',
          body: 'bg-elevated/50 flex min-h-45 flex-col justify-end gap-4 p-6 sm:p-8',
        }"
      >
        <div class="flex items-center justify-between">
          <span v-if="now" class="text-muted text-xs tabular-nums">
            {{ now.format("ddd, MMM D · h:mm:ss A") }}
          </span>
        </div>

        <Transition name="fade" mode="out-in">
          <CountdownDisplay
            v-if="preview"
            :key="`${interval}-${displayStyle}`"
            :progress="preview"
            :display-style="displayStyle"
            size="lg"
            align="start"
          />
        </Transition>
      </UCard>

      <!-- Interval -->
      <section class="space-y-3">
        <div>
          <h2 class="text-highlighted text-base font-semibold">Interval</h2>
          <p class="text-muted text-sm">
            Progress is measured against the real length of each period.
          </p>
        </div>

        <div
          class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          role="radiogroup"
          aria-label="Countdown interval"
        >
          <button
            v-for="option in INTERVAL_OPTIONS"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="interval === option.value"
            class="group flex flex-col gap-3 rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            :class="
              interval === option.value
                ? 'border-inverted bg-elevated ring-inverted ring-1'
                : 'border-default hover:border-accented hover:bg-elevated/50'
            "
            @click="selectInterval(option.value)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2">
                <UIcon :name="option.icon" class="text-toned size-5" />
                <span class="text-highlighted text-sm font-medium">
                  {{ option.label }}
                </span>
              </div>

              <UIcon
                v-if="interval === option.value"
                name="material-symbols:check-circle"
                class="text-highlighted size-5"
              />
            </div>

            <p class="text-muted text-xs leading-relaxed">
              {{ option.description }}
            </p>

            <div class="mt-auto space-y-1.5">
              <div class="bg-accented h-1 overflow-hidden rounded-full">
                <div
                  class="bg-inverted h-full rounded-full transition-[width] duration-1000 ease-linear"
                  :style="{
                    width: `${(progressFor(option.value)?.fraction ?? 0) * 100}%`,
                  }"
                />
              </div>

              <p
                class="text-muted flex justify-between text-[11px] tabular-nums"
              >
                <span class="truncate">
                  {{ progressFor(option.value)?.detail ?? "\u00a0" }}
                </span>
                <span v-if="progressFor(option.value)?.active">
                  {{
                    ((progressFor(option.value)?.fraction ?? 0) * 100).toFixed(
                      0,
                    )
                  }}%
                </span>
              </p>
            </div>
          </button>
        </div>
      </section>

      <!-- Style -->
      <section class="space-y-3">
        <div>
          <h2 class="text-highlighted text-base font-semibold">Style</h2>
          <p class="text-muted text-sm">How the countdown is drawn.</p>
        </div>

        <div
          class="grid grid-cols-1 gap-3 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Countdown style"
        >
          <button
            v-for="option in STYLE_OPTIONS"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="displayStyle === option.value"
            class="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            :class="
              displayStyle === option.value
                ? 'border-inverted bg-elevated ring-inverted ring-1'
                : 'border-default hover:border-accented hover:bg-elevated/50'
            "
            @click="selectStyle(option.value)"
          >
            <!-- Mini illustration -->
            <div
              class="bg-default border-default flex h-12 w-20 shrink-0 items-center justify-center rounded-md border px-2"
              aria-hidden="true"
            >
              <div
                v-if="option.value === 'dots'"
                class="grid grid-cols-6 gap-[3px]"
              >
                <span
                  v-for="i in 12"
                  :key="i"
                  class="size-1.5 rounded-[1px]"
                  :class="
                    i < 8
                      ? 'bg-inverted/60'
                      : i === 8
                        ? 'bg-inverted'
                        : 'bg-accented'
                  "
                />
              </div>

              <div
                v-else
                class="bg-accented h-1.5 w-full overflow-hidden rounded-full"
              >
                <div class="bg-inverted/70 h-full w-2/3 rounded-full" />
              </div>
            </div>

            <div class="min-w-0 flex-1">
              <p class="text-highlighted text-sm font-medium">
                {{ option.label }}
              </p>
              <p class="text-muted text-xs">{{ option.description }}</p>
            </div>

            <UIcon
              v-if="displayStyle === option.value"
              name="material-symbols:check-circle"
              class="text-highlighted size-5 shrink-0"
            />
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 150ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
