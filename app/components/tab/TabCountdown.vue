<script setup lang="ts">
// `addOnly` (phone layout): countdowns can be added, but tapping one doesn't
// open the editor and there's no delete button. Editing stays on desktop.
const props = withDefaults(defineProps<{ addOnly?: boolean }>(), {
  addOnly: false,
});

type RecurrenceUnit = "day" | "week" | "month" | "year";

interface Countdown {
  id: string;
  title: string;
  targetDate: string;
  recurring: boolean;
  recurrenceUnit: RecurrenceUnit | null;
  recurrenceValue: number | null;
  createdAt: string;
  updatedAt: string;
}

interface CountdownForm {
  title: string;
  targetDate: string;
  recurring: boolean;
  recurrenceUnit: RecurrenceUnit;
  recurrenceValue: number;
}

interface CountdownView extends Countdown {
  nextTargetAt: Date;
  remainingMs: number;
  remainingLabel: string;
  hoverLabel: string;
  recurringLabel: string | null;
  isComplete: boolean;
}

const RECURRENCE_UNITS: { label: string; value: RecurrenceUnit }[] = [
  { label: "Days", value: "day" },
  { label: "Weeks", value: "week" },
  { label: "Months", value: "month" },
  { label: "Years", value: "year" },
];

const { loggedIn } = useUserSession();
const toast = useToast();
const dayjs = useDayjs();
const config = useRuntimeConfig();
const limits = config.public.limits;

const TITLE_MAX_LENGTH = limits.text.titleMaxLength;
const ITEM_LIMIT = limits.itemLimit;

const { data, error } = await useFetch<Countdown[]>("/api/countdown");

if (error.value) {
  console.error("Error fetching countdowns:", error.value);
}

const countdowns = ref<Countdown[]>(data.value ?? []);

// Null until mounted, so remaining times always come from the user's clock.
const now = useNow();

useCountdownChime(countdowns, now);

const isFull = computed(() => countdowns.value.length >= ITEM_LIMIT);

// ---- Add / edit modal ----

const isModalOpen = ref(false);
const isSaving = ref(false);
const editingId = ref<string | null>(null);

const form = reactive<CountdownForm>({
  title: "",
  targetDate: "",
  recurring: false,
  recurrenceUnit: "year",
  recurrenceValue: 1,
});

// Optional "describe it" field that prefills the title and date.
const quickText = ref("");
const countdownParser = useCountdownParser();

const isParsing = ref(false);
const parseSource = ref<CountdownParseSource | null>(null);

// Filled only when the text holds several events. The modal then shows them as
// a checklist in place of the single-countdown fields.
const foundEvents = ref<(ParsedCountdown & { selected: boolean })[]>([]);
const selectedEvents = computed(() =>
  foundEvents.value.filter((event) => event.selected),
);
const slotsLeft = computed(() => ITEM_LIMIT - countdowns.value.length);

// Bumped on reset, so a slow parse can't fill a form that has since been closed.
let parseId = 0;

const fillFromText = async () => {
  if (!quickText.value.trim() || isParsing.value) return;

  const id = ++parseId;
  isParsing.value = true;
  parseSource.value = null;
  const { events, source } = await countdownParser.parse(quickText.value);

  if (id !== parseId) return;

  isParsing.value = false;
  foundEvents.value = [];

  const first = events[0];

  if (!first) {
    toast.add({
      title: "Couldn't read that",
      description: "Try including a date, or fill in the fields below.",
      color: "warning",
    });
    return;
  }

  parseSource.value = source;

  // Editing changes one countdown, so extra events are ignored there.
  if (events.length > 1 && !editingId.value) {
    foundEvents.value = events.map((event, index) => ({
      ...event,
      title: event.title || "Untitled event",
      selected: index < slotsLeft.value,
    }));
    return;
  }

  if (first.title) form.title = first.title.slice(0, TITLE_MAX_LENGTH);
  form.targetDate = first.targetDate;
};

const resetForm = () => {
  parseId++;
  isParsing.value = false;
  parseSource.value = null;
  foundEvents.value = [];
  quickText.value = "";
  form.title = "";
  form.targetDate = "";
  form.recurring = false;
  form.recurrenceUnit = "year";
  form.recurrenceValue = 1;
  editingId.value = null;
};

const toDateTimeLocal = (value: string | Date) =>
  dayjs(value).format("YYYY-MM-DDTHH:mm");

const openCreateModal = () => {
  if (isFull.value) {
    toast.add({
      title: "Limit reached",
      description: `You've reached the ${ITEM_LIMIT} countdown limit. Delete some to add more.`,
      color: "error",
    });

    return;
  }

  resetForm();
  form.targetDate = toDateTimeLocal(dayjs().add(1, "day").toDate());
  isModalOpen.value = true;
};

const openEditModal = (countdown: Countdown) => {
  editingId.value = countdown.id;
  form.title = countdown.title;
  form.targetDate = toDateTimeLocal(countdown.targetDate);
  form.recurring = countdown.recurring;
  form.recurrenceUnit = countdown.recurrenceUnit ?? "year";
  form.recurrenceValue = countdown.recurrenceValue ?? 1;
  isModalOpen.value = true;
};

const closeModal = () => {
  isModalOpen.value = false;
};

// Clear the form once the modal is gone, however it was closed.
watch(isModalOpen, (open) => {
  if (!open) resetForm();
});

// ---- Scheduling ----

const addInterval = addCountdownInterval;

const getNextTarget = getCountdownNextTarget;

const pluralize = (value: number, unit: string) =>
  `${value} ${unit}${value === 1 ? "" : "s"}`;

const getTimeParts = (targetAt: Date, referenceMs: number) => {
  let cursor = new Date(referenceMs);
  const targetMs = targetAt.getTime();

  if (targetMs <= referenceMs) {
    return {
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
    };
  }

  const countWholeUnits = (
    unit: "year" | "month",
    from: Date,
    endMs: number,
  ) => {
    let count = 0;
    let pointer = new Date(from);

    while (count < 1000) {
      const next = addInterval(pointer, unit, 1);

      if (next.getTime() > endMs) {
        break;
      }

      pointer = next;
      count += 1;
    }

    return { count, pointer };
  };

  const yearsResult = countWholeUnits("year", cursor, targetMs);
  cursor = yearsResult.pointer;

  const monthsResult = countWholeUnits("month", cursor, targetMs);
  cursor = monthsResult.pointer;

  let remaining = targetMs - cursor.getTime();
  const days = Math.floor(remaining / 86_400_000);
  remaining -= days * 86_400_000;
  const hours = Math.floor(remaining / 3_600_000);
  remaining -= hours * 3_600_000;
  const minutes = Math.floor(remaining / 60_000);
  remaining -= minutes * 60_000;
  const seconds = Math.floor(remaining / 1_000);

  return {
    years: yearsResult.count,
    months: monthsResult.count,
    days,
    hours,
    minutes,
    seconds,
    totalMs: targetMs - referenceMs,
  };
};

const formatRemaining = (countdown: Countdown, referenceMs: number) => {
  const nextTargetAt = getNextTarget(countdown, referenceMs);
  const parts = getTimeParts(nextTargetAt, referenceMs);

  if (parts.totalMs <= 0) {
    return {
      remainingMs: 0,
      remainingLabel: "Completed",
      hoverLabel: dayjs(nextTargetAt).format("ddd, MMM D, YYYY · h:mm A"),
      nextTargetAt,
    };
  }

  const concise = [
    parts.years > 0 ? pluralize(parts.years, "year") : null,
    parts.months > 0 ? pluralize(parts.months, "month") : null,
    parts.days > 0 ? pluralize(parts.days, "day") : null,
    parts.hours > 0 ? pluralize(parts.hours, "hour") : null,
    parts.minutes > 0 ? pluralize(parts.minutes, "minute") : null,
    pluralize(parts.seconds, "second"),
  ].filter(Boolean);

  return {
    remainingMs: parts.totalMs,
    remainingLabel: concise.slice(0, 2).join(", "),
    hoverLabel: concise.join(", "),
    nextTargetAt,
  };
};

const formatRecurringLabel = (countdown: Countdown) => {
  if (
    !countdown.recurring ||
    !countdown.recurrenceUnit ||
    !countdown.recurrenceValue
  ) {
    return null;
  }

  return countdown.recurrenceValue === 1
    ? `Every ${countdown.recurrenceUnit}`
    : `Every ${pluralize(countdown.recurrenceValue, countdown.recurrenceUnit)}`;
};

const formatTargetDate = (date: Date) => {
  const target = dayjs(date);

  return target.format(
    target.year() === dayjs().year() ? "MMM D" : "MMM D, YYYY",
  );
};

const sortedCountdowns = computed<CountdownView[]>(() => {
  // Before mount there is no clock yet: keep the API's order (computed with
  // the same rules) and leave the remaining time blank until the client takes over.
  const referenceMs = now.value?.valueOf() ?? null;

  return countdowns.value
    .map((countdown) => {
      if (referenceMs === null) {
        return {
          ...countdown,
          nextTargetAt: new Date(countdown.targetDate),
          remainingMs: new Date(countdown.targetDate).getTime(),
          remainingLabel: "",
          hoverLabel: "",
          recurringLabel: formatRecurringLabel(countdown),
          isComplete: false,
        };
      }

      const timing = formatRemaining(countdown, referenceMs);

      return {
        ...countdown,
        ...timing,
        recurringLabel: formatRecurringLabel(countdown),
        isComplete: timing.remainingMs <= 0,
      };
    })
    .sort((left, right) =>
      // Before mount, keep the order the API returned (already display order).
      referenceMs === null ? 0 : compareCountdowns(left, right),
    );
});

// ---- Modal preview and presets ----

const DATE_PRESETS: {
  label: string;
  amount: number;
  unit: "day" | "week" | "month" | "year";
}[] = [
  { label: "Tomorrow", amount: 1, unit: "day" },
  { label: "In a week", amount: 1, unit: "week" },
  { label: "In a month", amount: 1, unit: "month" },
  { label: "In a year", amount: 1, unit: "year" },
];

// Keeps the time of day already in the form and only moves the date.
const applyPreset = (preset: (typeof DATE_PRESETS)[number]) => {
  const current = form.targetDate ? dayjs(form.targetDate) : dayjs();
  const base = dayjs().hour(current.hour()).minute(current.minute()).second(0);

  form.targetDate = toDateTimeLocal(
    base.add(preset.amount, preset.unit).toDate(),
  );
};

const preview = computed(() => {
  if (!form.targetDate || !now.value) return null;

  const target = dayjs(form.targetDate);

  if (!target.isValid()) return null;

  const draft: Countdown = {
    id: "preview",
    title: form.title,
    targetDate: target.toISOString(),
    recurring: form.recurring,
    recurrenceUnit: form.recurring ? form.recurrenceUnit : null,
    recurrenceValue: form.recurring ? form.recurrenceValue || 1 : null,
    createdAt: "",
    updatedAt: "",
  };

  const timing = formatRemaining(draft, now.value.valueOf());
  const isPast = timing.remainingMs <= 0;
  const days = Math.floor(timing.remainingMs / 86_400_000);

  return {
    isPast,
    dateLabel: dayjs(timing.nextTargetAt).format("ddd, MMM D, YYYY · h:mm A"),
    headline: isPast
      ? "Passed"
      : days > 0
        ? pluralize(days, "day")
        : timing.remainingLabel,
    caption: isPast
      ? "This date is in the past"
      : (formatRecurringLabel(draft) ?? "to go"),
  };
});

const upcomingCount = computed(
  () => sortedCountdowns.value.filter((c) => !c.isComplete).length,
);

// ---- Persistence ----

const saveCountdown = async () => {
  const title = form.title.trim();

  if (!title || !form.targetDate) return;

  isSaving.value = true;

  const payload = {
    title,
    targetDate: dayjs(form.targetDate).toISOString(),
    recurring: form.recurring,
    recurrenceUnit: form.recurring ? form.recurrenceUnit : null,
    // UInputNumber leaves the value empty when the field is cleared.
    recurrenceValue: form.recurring ? form.recurrenceValue || 1 : null,
  };

  try {
    if (editingId.value) {
      const updated = await $fetch<Countdown>(
        `/api/countdown/${editingId.value}`,
        { method: "PATCH", body: payload },
      );

      const index = countdowns.value.findIndex((c) => c.id === updated.id);

      if (index !== -1) {
        countdowns.value.splice(index, 1, updated);
      }
    } else {
      const created = await $fetch<Countdown>("/api/countdown", {
        method: "POST",
        body: payload,
      });

      countdowns.value.push(created);
    }

    closeModal();
  } catch (cause) {
    toast.add({
      title: editingId.value
        ? "Couldn't update countdown"
        : "Couldn't add countdown",
      description: "Please check the values and try again.",
      color: "error",
    });
    console.error("Failed to save countdown:", cause);
  } finally {
    isSaving.value = false;
  }
};

// One at a time, so the server's item limit check sees each new countdown.
// Saved events leave the list, so a retry can't add them twice.
const saveFoundEvents = async () => {
  if (isSaving.value) return;

  isSaving.value = true;

  try {
    for (const event of selectedEvents.value) {
      const created = await $fetch<Countdown>("/api/countdown", {
        method: "POST",
        body: {
          title: event.title,
          targetDate: dayjs(event.targetDate).toISOString(),
        },
      });

      countdowns.value.push(created);
      foundEvents.value = foundEvents.value.filter((item) => item !== event);
    }

    closeModal();
  } catch (cause) {
    toast.add({
      title: "Couldn't add every countdown",
      description: "The ones still listed weren't added. Please try again.",
      color: "error",
    });
    console.error("Failed to save countdowns:", cause);
  } finally {
    isSaving.value = false;
  }
};

const submitForm = () =>
  foundEvents.value.length > 0 ? saveFoundEvents() : saveCountdown();

const canSubmit = computed(() => {
  if (isSaving.value) return false;

  if (foundEvents.value.length > 0) {
    const count = selectedEvents.value.length;
    return count > 0 && count <= slotsLeft.value;
  }

  return !!form.title.trim() && !!form.targetDate;
});

const submitLabel = computed(() => {
  if (editingId.value) return "Save changes";
  if (foundEvents.value.length === 0) return "Add countdown";

  return `Add ${pluralize(selectedEvents.value.length, "countdown")}`;
});

const deleteEditing = () => {
  const id = editingId.value;

  if (!id) return;

  closeModal();
  deleteCountdown(id);
};

const deleteCountdown = async (id: string) => {
  const index = countdowns.value.findIndex((c) => c.id === id);

  if (index === -1) return;

  const removed = countdowns.value[index]!;
  countdowns.value.splice(index, 1);

  try {
    await $fetch(`/api/countdown/${id}`, { method: "DELETE" });
  } catch (cause) {
    countdowns.value.splice(index, 0, removed);
    console.error("Failed to delete countdown:", cause);
  }
};
</script>

<template>
  <div>
    <TabLoginPrompt v-if="!loggedIn" />

    <div v-else class="flex flex-col gap-3">
      <div class="border-fg/15 flex items-center gap-3 border-b pb-2">
        <p class="text-fg/70 flex-1 text-sm">Your countdowns</p>

        <span
          v-if="countdowns.length > 0 && now"
          class="text-fg/45 text-xs tabular-nums"
          >{{ upcomingCount }} upcoming</span
        >

        <UTooltip text="Add a countdown">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 touch-hit flex cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="isFull"
            @click="openCreateModal"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
          </button>
        </UTooltip>
      </div>

      <UModal v-model:open="isModalOpen">
        <template #header="{ close }">
          <TabModalHeader
            icon="i-lucide-hourglass"
            :title="editingId ? 'Edit countdown' : 'New countdown'"
            @close="close"
          />
        </template>

        <template #body>
          <form class="space-y-5" @submit.prevent="canSubmit && submitForm()">
            <!-- Live preview -->
            <div
              v-if="foundEvents.length === 0"
              class="bg-elevated/50 ring-default flex items-center gap-4 rounded-lg p-4 ring"
            >
              <div class="min-w-0 flex-1">
                <p class="text-highlighted truncate text-sm font-medium">
                  {{ form.title.trim() || "Untitled event" }}
                </p>
                <p class="text-muted truncate text-xs">
                  {{ preview?.dateLabel ?? "Pick a date" }}
                </p>
              </div>

              <div class="shrink-0 text-right">
                <p
                  class="text-highlighted text-lg font-semibold tabular-nums"
                  :class="{ 'text-muted': preview?.isPast }"
                >
                  {{ preview?.headline ?? "—" }}
                </p>
                <p class="text-muted text-xs">
                  {{ preview?.caption ?? "" }}
                </p>
              </div>
            </div>

            <!-- New countdowns start here; editing starts on Title instead. The
                 example sits in the help text so it stays visible while typing. -->
            <UFormField label="Describe it" hint="Optional">
              <template #help>
                <span v-if="parseSource" class="flex items-center gap-1.5">
                  <UIcon
                    :name="
                      parseSource === 'ai'
                        ? 'i-lucide-sparkles'
                        : 'i-lucide-text-search'
                    "
                    class="size-3 shrink-0"
                  />
                  {{
                    parseSource === "ai" ? "Read with AI" : "Read without AI"
                  }}
                </span>
                <template v-else>
                  For example, “Spring begins March 20, 2027 at 1:25 PM PDT”, or
                  paste an itinerary. Uses AI when available.
                </template>
              </template>

              <div class="flex gap-2">
                <UInput
                  v-model="quickText"
                  placeholder="What are you counting down to?"
                  class="min-w-0 flex-1"
                  :autofocus="!editingId"
                  @keydown.enter.prevent="fillFromText"
                />
                <UButton
                  label="Fill"
                  icon="i-lucide-sparkles"
                  color="neutral"
                  variant="soft"
                  :loading="isParsing"
                  :disabled="!quickText.trim()"
                  @click="fillFromText"
                />
              </div>
            </UFormField>

            <div v-if="foundEvents.length > 0" class="space-y-3">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-medium">
                  Found {{ foundEvents.length }} events
                </p>
                <UButton
                  label="Enter one by hand"
                  color="neutral"
                  variant="link"
                  size="xs"
                  :disabled="isSaving"
                  @click="foundEvents = []"
                />
              </div>

              <div class="ring-default space-y-3 rounded-lg p-4 ring">
                <UCheckbox
                  v-for="(event, index) in foundEvents"
                  :key="index"
                  v-model="event.selected"
                  :label="event.title"
                  :description="
                    dayjs(event.targetDate).format('ddd, MMM D, YYYY · h:mm A')
                  "
                  :disabled="isSaving"
                />
              </div>

              <p
                v-if="selectedEvents.length > slotsLeft"
                class="text-muted text-xs"
              >
                You have room for {{ slotsLeft }} more.
              </p>
            </div>

            <template v-else>
              <UFormField
                label="Title"
                :hint="
                  form.title.length > 0
                    ? `${form.title.length}/${TITLE_MAX_LENGTH}`
                    : undefined
                "
              >
                <UInput
                  v-model="form.title"
                  placeholder="Anniversary"
                  :maxlength="TITLE_MAX_LENGTH"
                  class="w-full"
                  :autofocus="!!editingId"
                />
              </UFormField>

              <UFormField label="Date and time">
                <UInput
                  v-model="form.targetDate"
                  type="datetime-local"
                  class="w-full"
                />

                <div class="mt-2 flex flex-wrap gap-1.5">
                  <UButton
                    v-for="preset in DATE_PRESETS"
                    :key="preset.label"
                    :label="preset.label"
                    color="neutral"
                    variant="soft"
                    size="xs"
                    @click="applyPreset(preset)"
                  />
                </div>
              </UFormField>

              <div class="ring-default space-y-4 rounded-lg p-4 ring">
                <USwitch v-model="form.recurring" label="Repeats" />

                <div
                  v-if="form.recurring"
                  class="grid grid-cols-[auto_96px_minmax(0,1fr)] items-center gap-3"
                >
                  <span class="text-muted text-sm">Every</span>

                  <UInputNumber
                    v-model="form.recurrenceValue"
                    :min="limits.countdown.recurrenceMin"
                    :max="limits.countdown.recurrenceMax"
                  />

                  <USelect
                    v-model="form.recurrenceUnit"
                    :items="RECURRENCE_UNITS"
                    class="w-full"
                  />
                </div>
              </div>
            </template>

            <!-- Lets Enter submit from any field -->
            <button type="submit" class="hidden" />
          </form>
        </template>

        <template #footer>
          <div class="flex w-full items-center justify-between gap-3">
            <UButton
              v-if="editingId"
              label="Delete"
              icon="material-symbols:delete"
              color="error"
              variant="ghost"
              @click="deleteEditing"
            />
            <UButton
              v-else
              label="Cancel"
              color="neutral"
              variant="ghost"
              @click="closeModal"
            />

            <UButton
              :label="submitLabel"
              icon="i-lucide-check"
              color="neutral"
              variant="solid"
              :loading="isSaving"
              :disabled="!canSubmit"
              @click="submitForm"
            />
          </div>
        </template>
      </UModal>

      <TransitionGroup
        name="countdown-item"
        tag="ul"
        class="relative flex flex-col gap-3"
      >
        <li
          v-for="countdown in sortedCountdowns"
          :key="countdown.id"
          class="group/item relative flex items-start gap-3"
        >
          <button
            type="button"
            class="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default"
            :disabled="props.addOnly"
            @click="openEditModal(countdown)"
          >
            <div class="flex items-baseline justify-between gap-3">
              <div class="min-w-0">
                <p
                  class="truncate text-sm transition-colors"
                  :class="
                    countdown.isComplete
                      ? 'text-fg/50 group-hover/item:text-fg/70'
                      : 'text-fg/80 group-hover/item:text-fg/95'
                  "
                >
                  {{ countdown.title }}
                </p>

                <p class="text-fg/50 flex items-center gap-1 text-xs">
                  <UTooltip
                    v-if="countdown.remainingLabel"
                    :text="countdown.hoverLabel"
                    :delay-duration="300"
                  >
                    <span class="tabular-nums">{{
                      countdown.remainingLabel
                    }}</span>
                  </UTooltip>

                  <template v-if="countdown.recurringLabel">
                    <span v-if="countdown.remainingLabel">·</span>
                    <UIcon name="i-lucide-repeat" class="size-3" />
                    <span>{{ countdown.recurringLabel }}</span>
                  </template>
                </p>
              </div>

              <p
                class="text-fg/40 shrink-0 text-[11px] tabular-nums transition-opacity"
                :class="{
                  'pointer-fine:group-hover/item:opacity-0': !props.addOnly,
                }"
              >
                {{ formatTargetDate(countdown.nextTargetAt) }}
              </p>
            </div>
          </button>

          <!-- With a mouse, this takes the date's place on hover, so dates can
               sit flush with the panel's edge. -->
          <button
            v-if="!props.addOnly"
            type="button"
            class="text-fg/0 group-hover/item:text-fg/45 hover:!text-fg/70 pointer-coarse:text-fg/35 touch-hit mt-0.5 shrink-0 cursor-pointer transition-colors pointer-fine:absolute pointer-fine:top-0 pointer-fine:right-0"
            @click="deleteCountdown(countdown.id)"
          >
            <UIcon name="material-symbols:delete" class="size-3.5" />
          </button>
        </li>
      </TransitionGroup>

      <p v-if="countdowns.length === 0" class="text-fg/45 text-sm">
        No countdowns yet. Add an event to start counting down!
      </p>
    </div>
  </div>
</template>

<style scoped>
.countdown-item-move,
.countdown-item-enter-active,
.countdown-item-leave-active {
  transition: all 0.25s ease;
}

.countdown-item-enter-from,
.countdown-item-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.countdown-item-leave-active {
  position: absolute;
  width: 100%;
}
</style>
