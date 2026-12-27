<script setup lang="ts">
interface Habit {
  id: string;
  name: string;
  completedDates: string[];
}

// `stacked` (phone layout) puts each habit's day circles on their own row,
// large enough to tap, with the day letter inside each circle.
const props = withDefaults(defineProps<{ stacked?: boolean }>(), {
  stacked: false,
});

const DATE_FORMAT = "YYYY-MM-DD";
const VISIBLE_DAYS = 7;

const { loggedIn } = useUserSession();
const toast = useToast();
const dayjs = useDayjs();
const config = useRuntimeConfig();
const limits = config.public.limits;

const HABIT_LIMIT = limits.habit.habitLimit;
const HABIT_MAX_LENGTH = limits.text.habitMaxLength;

// One extra day of history covers any timezone gap between server and client.
const from = dayjs()
  .subtract(limits.habit.historyDays + 1, "day")
  .format(DATE_FORMAT);

const { data, error } = await useFetch<Habit[]>("/api/habit", {
  query: { from },
});

if (error.value) {
  console.error("Error fetching habits:", error.value);
}

const habits = ref<Habit[]>(data.value ?? []);

// Null until mounted, so dates always come from the user's local clock.
const now = useNow();
const today = computed(() => now.value?.format(DATE_FORMAT) ?? null);

const visibleDays = computed(() => {
  if (!now.value) return [];

  const start = now.value.startOf("day");

  return Array.from({ length: VISIBLE_DAYS }, (_, i) => {
    const day = start.subtract(VISIBLE_DAYS - 1 - i, "day");

    return {
      date: day.format(DATE_FORMAT),
      label: day.format("dd").charAt(0),
      fullLabel: day.format("ddd, MMM D"),
    };
  });
});

const completedSet = (habit: Habit) => new Set(habit.completedDates);

// Consecutive completed days ending today. If today isn't done yet the streak
// is still alive from yesterday, so count back from there instead.
const streakFor = (habit: Habit) => {
  if (!now.value) return 0;

  const done = completedSet(habit);
  let cursor = now.value.startOf("day");

  if (!done.has(cursor.format(DATE_FORMAT))) {
    cursor = cursor.subtract(1, "day");
  }

  let streak = 0;

  while (done.has(cursor.format(DATE_FORMAT))) {
    streak++;
    cursor = cursor.subtract(1, "day");
  }

  return streak;
};

// ---- Year view (opened by clicking a habit's streak) ----

const YEAR_WEEKS = 53;

const yearHabitId = ref<string | null>(null);
const yearHabit = computed(
  () => habits.value.find((h) => h.id === yearHabitId.value) ?? null,
);
const isYearOpen = computed({
  get: () => yearHabit.value !== null,
  set: (open) => {
    if (!open) yearHabitId.value = null;
  },
});

const openYear = (habit: Habit) => {
  yearHabitId.value = habit.id;
};

interface YearCell {
  date: string;
  label: string;
  done: boolean;
  future: boolean;
}

// GitHub-style grid: one column per week (Sunday first), ending this week.
const yearWeeks = computed<YearCell[][]>(() => {
  const habit = yearHabit.value;

  if (!habit || !now.value) return [];

  const done = completedSet(habit);
  const todayStart = now.value.startOf("day");
  const start = todayStart.startOf("week").subtract(YEAR_WEEKS - 1, "week");

  return Array.from({ length: YEAR_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = start.add(w * 7 + d, "day");
      const date = day.format(DATE_FORMAT);

      return {
        date,
        label: day.format("ddd, MMM D, YYYY"),
        done: done.has(date),
        future: day.isAfter(todayStart),
      };
    }),
  );
});

// A month label is about three week columns wide.
const MONTH_LABEL_MIN_WEEKS = 3;

// Month label above the first week column that starts in a new month.
const yearMonthLabels = computed(() => {
  const labels = yearWeeks.value.map((week, i) => {
    const month = week[0]!.date.slice(0, 7);
    const prevMonth = yearWeeks.value[i - 1]?.[0]!.date.slice(0, 7);

    return i === 0 || month !== prevMonth
      ? dayjs(week[0]!.date).format("MMM")
      : "";
  });

  // The first column is always labelled, so drop it when the next month starts
  // too soon after; otherwise the two labels overlap (e.g. "Nov" and "Dec").
  const nextLabel = labels.findIndex((label, i) => i > 0 && label !== "");

  if (nextLabel !== -1 && nextLabel < MONTH_LABEL_MIN_WEEKS) {
    labels[0] = "";
  }

  return labels;
});

const yearStats = computed(() => {
  const habit = yearHabit.value;
  const cells = yearWeeks.value.flat().filter((c) => !c.future);

  if (!habit || cells.length === 0) {
    return { current: 0, longest: 0, total: 0 };
  }

  let longest = 0;
  let run = 0;

  for (const cell of cells) {
    run = cell.done ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  return {
    current: streakFor(habit),
    longest,
    total: cells.filter((c) => c.done).length,
  };
});

// ---- Share a text version of the streak on X ----

const SHARE_DAYS = 14;

// e.g.
//   🔥 12-day streak: Read 20 pages
//
//   ⬜🟩🟩🟩🟩🟩🟩
//   🟩🟩🟩🟩🟩🟩🟩
//
//   Tracked with kato.day
const shareText = computed(() => {
  const habit = yearHabit.value;

  if (!habit || !now.value) return "";

  const done = completedSet(habit);
  const start = now.value.startOf("day").subtract(SHARE_DAYS - 1, "day");
  const squares = Array.from({ length: SHARE_DAYS }, (_, i) =>
    done.has(start.add(i, "day").format(DATE_FORMAT)) ? "🟩" : "⬜",
  );
  const rows = [squares.slice(0, 7).join(""), squares.slice(7).join("")];

  const streak = streakFor(habit);
  const headline =
    streak > 0
      ? `🔥 ${streak}-day streak: ${habit.name}`
      : `Building a new habit: ${habit.name}`;

  return `${headline}\n\n${rows.join("\n")}\n\nTracked with ${EXPORT_SOURCE}`;
});

const shareOnX = () => {
  if (!shareText.value) return;

  const url = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText.value)}`;
  window.open(url, "_blank", "noopener,noreferrer");
};

// ---- Export the year view as a PNG ----

const colorMode = useColorMode();
const isExporting = ref(false);

const EXPORT_SOURCE = "kato.day";

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
) => {
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  ctx.fill();
};

// Draws the card by hand on a canvas so the export looks the same everywhere,
// independent of the modal's layout or the wallpaper behind it.
const exportYearImage = async () => {
  const habit = yearHabit.value;
  const weeks = yearWeeks.value;

  if (!habit || weeks.length === 0 || isExporting.value) return;

  isExporting.value = true;

  try {
    const dark = colorMode.value === "dark";
    const palette = dark
      ? { bg: "#0c0c0e", fg: "#f4f4f5", muted: "#a1a1aa", empty: "#27272a" }
      : { bg: "#ffffff", fg: "#18181b", muted: "#71717a", empty: "#e4e4e7" };

    const fontFamily =
      getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

    const CELL = 12;
    const GAP = 3;
    const PAD = 40;
    const gridWidth = weeks.length * (CELL + GAP) - GAP;
    const gridHeight = 7 * (CELL + GAP) - GAP;

    const width = gridWidth + PAD * 2;
    const titleY = PAD + 24;
    const statsY = titleY + 44;
    const monthsY = statsY + 52;
    const gridY = monthsY + 10;
    const footerY = gridY + gridHeight + 36;
    const height = footerY + PAD - 8;

    const scale = 2; // crisp on high-DPI screens
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");

    if (!ctx) throw new Error("Canvas 2D context unavailable");

    ctx.scale(scale, scale);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = "alphabetic";

    // Title
    ctx.fillStyle = palette.fg;
    ctx.font = `600 22px ${fontFamily}`;
    ctx.fillText(habit.name, PAD, titleY, gridWidth);

    // Stats
    const stats = [
      { value: yearStats.value.current, label: "Current streak" },
      { value: yearStats.value.longest, label: "Longest streak" },
      { value: yearStats.value.total, label: "Days this year" },
    ];

    stats.forEach((stat, i) => {
      const x = PAD + i * 140;
      ctx.fillStyle = palette.fg;
      ctx.font = `600 24px ${fontFamily}`;
      ctx.fillText(String(stat.value), x, statsY);
      ctx.fillStyle = palette.muted;
      ctx.font = `400 12px ${fontFamily}`;
      ctx.fillText(stat.label, x, statsY + 18);
    });

    // Month labels
    ctx.fillStyle = palette.muted;
    ctx.font = `400 10px ${fontFamily}`;
    yearMonthLabels.value.forEach((label, w) => {
      if (label) ctx.fillText(label, PAD + w * (CELL + GAP), monthsY);
    });

    // Grid
    weeks.forEach((week, w) => {
      week.forEach((cell, d) => {
        if (cell.future) return;

        ctx.fillStyle = cell.done ? palette.fg : palette.empty;
        roundRect(
          ctx,
          PAD + w * (CELL + GAP),
          gridY + d * (CELL + GAP),
          CELL,
          2.5,
        );
      });
    });

    // Footer: date range on the left, source on the right
    const firstDate = weeks[0]![0]!.date;
    ctx.fillStyle = palette.muted;
    ctx.font = `400 12px ${fontFamily}`;
    ctx.fillText(
      `${dayjs(firstDate).format("MMM D, YYYY")} – ${now.value!.format("MMM D, YYYY")}`,
      PAD,
      footerY,
    );

    ctx.font = `500 12px ${fontFamily}`;
    ctx.textAlign = "right";
    ctx.fillText(EXPORT_SOURCE, width - PAD, footerY);
    ctx.textAlign = "left";

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );

    if (!blob) throw new Error("Failed to encode image");

    const slug =
      habit.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "habit";

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-streak-${today.value}.png`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    toast.add({
      title: "Export failed",
      description: "Couldn't create the image. Please try again.",
      color: "error",
    });
    console.error("Failed to export habit image:", e);
  } finally {
    isExporting.value = false;
  }
};

const newName = ref("");
const isAdding = ref(false);

const addHabit = async () => {
  const name = newName.value.trim();

  if (!name || isAdding.value) return;

  if (habits.value.length >= HABIT_LIMIT) {
    toast.add({
      title: "Limit reached",
      description: `You've reached the ${HABIT_LIMIT} habit limit. Delete some to add more.`,
      color: "error",
    });

    return;
  }

  isAdding.value = true;

  try {
    const created = await $fetch<Habit>("/api/habit", {
      method: "POST",
      body: { name },
    });

    habits.value.push(created);
    newName.value = "";
  } catch (e) {
    toast.add({
      title: "Couldn't add habit",
      description: "Something went wrong. Please try again.",
      color: "error",
    });
    console.error("Failed to add habit:", e);
  } finally {
    isAdding.value = false;
  }
};

const toggleDay = async (habit: Habit, date: string) => {
  const previous = [...habit.completedDates];
  const completed = !previous.includes(date);

  habit.completedDates = completed
    ? [...previous, date].sort()
    : previous.filter((d) => d !== date);

  try {
    await $fetch(`/api/habit/${habit.id}/completion`, {
      method: "POST",
      body: { date, completed },
    });
  } catch (e) {
    habit.completedDates = previous;
    console.error("Failed to toggle habit:", e);
  }
};

// Deleting a habit also deletes its whole history, so ask first.
const pendingDelete = ref<Habit | null>(null);

const isDeleteConfirmOpen = computed({
  get: () => pendingDelete.value !== null,
  set: (open) => {
    if (!open) pendingDelete.value = null;
  },
});

const confirmDelete = () => {
  const habit = pendingDelete.value;
  pendingDelete.value = null;

  if (habit) deleteHabit(habit.id);
};

const deleteHabit = async (id: string) => {
  const index = habits.value.findIndex((h) => h.id === id);

  if (index === -1) return;

  const removed = habits.value[index]!;
  habits.value.splice(index, 1);

  try {
    await $fetch(`/api/habit/${id}`, { method: "DELETE" });
  } catch (e) {
    habits.value.splice(index, 0, removed);
    console.error("Failed to delete habit:", e);
  }
};

const editingId = ref<string | null>(null);
const editingName = ref("");

const startEditing = (habit: Habit) => {
  editingId.value = habit.id;
  editingName.value = habit.name;
};

const saveEditing = async (habit: Habit) => {
  const name = editingName.value.trim();
  editingId.value = null;

  if (!name || name === habit.name) return;

  const previous = habit.name;
  habit.name = name;

  try {
    await $fetch(`/api/habit/${habit.id}`, {
      method: "PATCH",
      body: { name },
    });
  } catch (e) {
    habit.name = previous;
    console.error("Failed to rename habit:", e);
  }
};

// Touch screens have no double-click, so a single tap on a name edits it.
const isCoarsePointer = useCoarsePointer();

const onNameTap = (habit: Habit) => {
  if (isCoarsePointer.value) startEditing(habit);
};

// Focuses the edit field as it appears (the autofocus attribute only applies
// on page load).
const vFocus = { mounted: (el: HTMLElement) => el.focus() };

const onEditKeydown = (e: KeyboardEvent, habit: Habit) => {
  if (e.key === "Enter") saveEditing(habit);
  if (e.key === "Escape") editingId.value = null;
};

const doneTodayCount = computed(() =>
  today.value
    ? habits.value.filter((h) => h.completedDates.includes(today.value!)).length
    : 0,
);
</script>

<template>
  <div>
    <TabLoginPrompt v-if="!loggedIn" />

    <div v-else class="flex flex-col gap-3">
      <!-- A form, so Enter (or a phone keyboard's Go/Return key) submits it
           exactly like the plus button. -->
      <form
        class="border-fg/15 flex items-center gap-3 border-b pb-2"
        @submit.prevent="addHabit"
      >
        <input
          v-model="newName"
          type="text"
          placeholder="Add a habit..."
          :maxlength="HABIT_MAX_LENGTH"
          class="text-fg/85 placeholder-fg/70 flex-1 bg-transparent text-sm outline-none read-only:opacity-50"
          :readonly="isAdding"
          enterkeyhint="enter"
        />

        <span
          v-if="habits.length > 0 && today"
          class="text-fg/45 text-xs tabular-nums"
          >{{ doneTodayCount }}/{{ habits.length }} today</span
        >

        <button
          type="submit"
          aria-label="Add"
          class="text-fg/50 hover:text-fg/80 touch-hit flex cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
          :disabled="isAdding || !newName.trim()"
        >
          <UIcon name="i-lucide-plus" class="size-4" />
        </button>
      </form>

      <div
        v-if="!props.stacked && habits.length > 0 && visibleDays.length > 0"
        class="flex items-center gap-3"
      >
        <span class="flex-1" />
        <div class="flex gap-1.5">
          <span
            v-for="day in visibleDays"
            :key="day.date"
            class="w-4 text-center text-[10px]"
            :class="day.date === today ? 'text-fg/70' : 'text-fg/40'"
            >{{ day.label }}</span
          >
        </div>
        <span class="w-8" />
      </div>

      <UModal v-model:open="isYearOpen" :ui="{ content: 'sm:max-w-3xl' }">
        <template #header="{ close }">
          <TabModalHeader
            icon="i-lucide-flame"
            :title="yearHabit?.name ?? ''"
            description="Your last 12 months at a glance."
            @close="close"
          />
        </template>

        <template #body>
          <div class="space-y-5">
            <div class="grid grid-cols-3 gap-3">
              <div
                v-for="stat in [
                  { label: 'Current streak', value: yearStats.current },
                  { label: 'Longest streak', value: yearStats.longest },
                  { label: 'Days this year', value: yearStats.total },
                ]"
                :key="stat.label"
                class="bg-elevated/50 ring-default rounded-lg px-4 py-3 ring"
              >
                <p class="text-highlighted text-xl font-semibold tabular-nums">
                  {{ stat.value }}
                </p>
                <p class="text-muted text-xs">{{ stat.label }}</p>
              </div>
            </div>

            <div class="overflow-x-auto pb-1">
              <div class="inline-flex flex-col gap-1">
                <div class="flex gap-[3px]">
                  <span
                    v-for="(label, i) in yearMonthLabels"
                    :key="i"
                    class="text-muted w-[10px] overflow-visible text-[10px] whitespace-nowrap"
                    >{{ label }}</span
                  >
                </div>

                <div class="flex gap-[3px]">
                  <div
                    v-for="(week, w) in yearWeeks"
                    :key="w"
                    class="flex flex-col gap-[3px]"
                  >
                    <span
                      v-for="cell in week"
                      :key="cell.date"
                      :title="cell.future ? undefined : cell.label"
                      class="size-[10px] rounded-[2px]"
                      :class="[
                        cell.future
                          ? 'bg-transparent'
                          : cell.done
                            ? 'bg-inverted'
                            : 'bg-accented',
                        cell.date === today
                          ? 'ring-inverted/50 ring-1 ring-offset-1'
                          : '',
                      ]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>

        <template #footer>
          <div class="flex w-full items-center justify-end gap-3">
            <UButton
              label="Post on X"
              icon="i-simple-icons-x"
              color="neutral"
              variant="outline"
              @click="shareOnX"
            />

            <UButton
              label="Export as image"
              icon="i-lucide-image-down"
              color="neutral"
              variant="solid"
              :loading="isExporting"
              :disabled="isExporting"
              @click="exportYearImage"
            />
          </div>
        </template>
      </UModal>

      <UModal
        v-model:open="isDeleteConfirmOpen"
        :title="`Delete “${pendingDelete?.name ?? ''}”?`"
        description="This also deletes its streak and completion history. It can't be undone."
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="soft"
              @click="isDeleteConfirmOpen = false"
            />

            <UButton
              label="Delete habit"
              color="error"
              variant="solid"
              @click="confirmDelete"
            />
          </div>
        </template>
      </UModal>

      <TransitionGroup
        name="habit-item"
        tag="ul"
        class="relative flex flex-col"
        :class="props.stacked ? 'gap-5' : 'gap-2'"
      >
        <li
          v-for="habit in habits"
          :key="habit.id"
          class="group/item items-center"
          :class="
            props.stacked
              ? 'grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-2.5'
              : 'flex gap-3'
          "
        >
          <input
            v-if="editingId === habit.id"
            v-model="editingName"
            type="text"
            :maxlength="HABIT_MAX_LENGTH"
            v-focus
            class="text-fg/85 border-fg/20 min-w-0 flex-1 border-b bg-transparent text-sm outline-none"
            @keydown="onEditKeydown($event, habit)"
            @blur="saveEditing(habit)"
          />
          <span
            v-else
            class="text-fg/80 min-w-0 flex-1 cursor-text truncate text-sm"
            @click="onNameTap(habit)"
            @dblclick="startEditing(habit)"
          >
            {{ habit.name }}
          </span>

          <div
            class="flex"
            :class="
              props.stacked
                ? 'col-span-3 row-start-2 justify-between'
                : 'order-1 gap-1.5'
            "
          >
            <UTooltip
              v-for="day in visibleDays"
              :key="day.date"
              :text="day.fullLabel"
              :delay-duration="300"
            >
              <button
                type="button"
                class="flex shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
                :class="[
                  props.stacked ? 'size-8' : 'size-4',
                  habit.completedDates.includes(day.date)
                    ? 'border-fg/40 bg-fg/20'
                    : 'border-fg/20 hover:border-fg/40',
                  day.date === today ? 'ring-fg/25 ring-1 ring-offset-0' : '',
                ]"
                @click="toggleDay(habit, day.date)"
              >
                <UIcon
                  v-if="habit.completedDates.includes(day.date)"
                  name="i-lucide-check"
                  class="text-fg/80"
                  :class="props.stacked ? 'size-4' : 'size-2.5'"
                />
                <span
                  v-else-if="props.stacked"
                  class="text-[11px]"
                  :class="day.date === today ? 'text-fg/75' : 'text-fg/45'"
                  >{{ day.label }}</span
                >
              </button>
            </UTooltip>
          </div>

          <UTooltip text="Current streak · view year">
            <button
              type="button"
              class="hover:text-fg/90 touch-hit flex w-8 cursor-pointer items-center justify-end gap-0.5 text-xs tabular-nums transition-colors"
              :class="[
                streakFor(habit) > 0 ? 'text-fg/70' : 'text-fg/35',
                props.stacked ? '' : 'order-1',
              ]"
              @click="openYear(habit)"
            >
              <UIcon name="i-lucide-flame" class="size-3" />
              {{ streakFor(habit) }}
            </button>
          </UTooltip>

          <!-- Shown before the day circles (which have order-1) on desktop, so
               streaks can sit flush with the panel's edge. -->
          <button
            type="button"
            class="text-fg/0 group-hover/item:text-fg/45 hover:!text-fg/70 pointer-coarse:text-fg/35 touch-hit transition-colors"
            :aria-label="`Delete ${habit.name}`"
            @click="pendingDelete = habit"
          >
            <UIcon name="material-symbols:delete" class="size-3.5" />
          </button>
        </li>
      </TransitionGroup>

      <p v-if="habits.length === 0" class="text-fg/45 text-sm">
        No habits yet. Add one to start building a streak!
      </p>
    </div>
  </div>
</template>

<style scoped>
.habit-item-move,
.habit-item-enter-active,
.habit-item-leave-active {
  transition: all 0.25s ease;
}

.habit-item-enter-from,
.habit-item-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.habit-item-leave-active {
  position: absolute;
  width: 100%;
}
</style>
