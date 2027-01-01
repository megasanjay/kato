<script setup lang="ts">
definePageMeta({
  middleware: ["auth", "admin"],
  layout: "admin",
});

useSeoMeta({
  title: "Affirmations | Admin",
});

type AdminAffirmation = {
  id: string;
  date: string;
  affirmation: string;
};

type AffirmationFilter = "all" | "upcoming" | "past";

const dayjs = useDayjs();
const toast = useToast();

const {
  data: affirmations,
  error,
  status,
} = await useFetch<AdminAffirmation[]>("/api/admin/affirmation", {
  method: "GET",
});

const errorMessage = (value: unknown) =>
  value && typeof value === "object" && "data" in value
    ? (value as { data?: { message?: string } }).data?.message
    : undefined;

const showError = (title: string, value: unknown, fallback: string) =>
  toast.add({
    title,
    description: errorMessage(value) || fallback,
    icon: "material-symbols:error",
    color: "error",
  });

if (error.value) {
  showError(
    "Unable to load affirmations",
    error.value,
    "An error occurred while fetching affirmations.",
  );
}

const filter = ref<AffirmationFilter>("all");
const confirmDeleteId = ref<string | null>(null);
const deletingId = ref<string | null>(null);

// ---- Dates ----

const now = useNow();

const today = computed(() => (now.value ?? dayjs()).format("YYYY-MM-DD"));

const formattedDate = (date: string) =>
  dayjs(date).format("dddd, MMMM D, YYYY");

const relativeDay = (date: string) => {
  const diff = dayjs(date).diff(dayjs(today.value), "day");

  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 0) return `In ${diff} days`;

  return `${Math.abs(diff)} days ago`;
};

// Dates are YYYY-MM-DD, so they compare correctly as strings.
const isUpcoming = (date: string) => date > today.value;

// ---- Schedule ----

const list = computed(() => affirmations.value ?? []);

const todayAffirmation = computed(() =>
  list.value.find((entry) => entry.date === today.value),
);

const upcoming = computed(() =>
  // Soonest first reads more naturally for the schedule.
  list.value
    .filter((entry) => isUpcoming(entry.date))
    .sort((a, b) => a.date.localeCompare(b.date)),
);

const past = computed(() =>
  list.value.filter((entry) => entry.date < today.value),
);

const filterItems = computed(() => [
  { label: "All", value: "all", badge: list.value.length },
  { label: "Upcoming", value: "upcoming", badge: upcoming.value.length },
  { label: "Past", value: "past", badge: past.value.length },
]);

const filteredAffirmations = computed(() => {
  if (filter.value === "upcoming") return upcoming.value;
  if (filter.value === "past") return past.value;

  return list.value;
});

const nextEmptyDate = () => {
  const taken = new Set(list.value.map((entry) => entry.date));
  let date = dayjs(today.value);

  while (taken.has(date.format("YYYY-MM-DD"))) {
    date = date.add(1, "day");
  }

  return date.format("YYYY-MM-DD");
};

// ---- Editor ----

const editorOpen = ref(false);
// Null while adding a new affirmation.
const editing = ref<AdminAffirmation | null>(null);
const form = reactive({ date: "", affirmation: "" });
const saving = ref(false);
const suggesting = ref(false);
const suggested = ref<string[]>([]);
// Changes each time the editor opens, so a suggestion that arrives late can't
// land on a different day.
let editorSession = 0;

const dateTaken = computed(
  () => !editing.value && list.value.some((entry) => entry.date === form.date),
);

const canSave = computed(() => {
  const text = form.affirmation.trim();

  return (
    !!text &&
    !!form.date &&
    (!!editing.value || form.date >= today.value) &&
    !dateTaken.value &&
    !suggesting.value &&
    text !== editing.value?.affirmation
  );
});

const openEditor = (entry: AdminAffirmation | null) => {
  editing.value = entry;
  form.date = entry?.date ?? nextEmptyDate();
  form.affirmation = entry?.affirmation ?? "";
  suggested.value = [];
  suggesting.value = false;
  editorSession++;
  editorOpen.value = true;
};

const suggest = async () => {
  if (suggesting.value) {
    return;
  }

  suggesting.value = true;

  const session = editorSession;

  try {
    const { affirmation } = await $fetch<{ affirmation: string }>(
      "/api/admin/affirmation/suggest",
      { method: "POST", body: { avoid: suggested.value.slice(-50) } },
    );

    if (session !== editorSession) return;

    suggested.value.push(affirmation);
    form.affirmation = affirmation;
  } catch (suggestError: unknown) {
    if (session !== editorSession) return;

    showError(
      "Suggestion failed",
      suggestError,
      "Could not write a new affirmation.",
    );
  } finally {
    if (session === editorSession) suggesting.value = false;
  }
};

const save = async () => {
  if (saving.value || !canSave.value) {
    return;
  }

  saving.value = true;

  const affirmation = form.affirmation.trim();

  try {
    const saved = editing.value
      ? await $fetch<AdminAffirmation>(
          `/api/admin/affirmation/${editing.value.id}`,
          { method: "PATCH", body: { affirmation } },
        )
      : await $fetch<AdminAffirmation>("/api/admin/affirmation", {
          method: "POST",
          body: { date: form.date, affirmation },
        });

    affirmations.value = [
      ...list.value.filter((entry) => entry.id !== saved.id),
      saved,
    ].sort((a, b) => b.date.localeCompare(a.date));

    toast.add({
      title: editing.value ? "Affirmation updated" : "Affirmation added",
      description: `Saved for ${formattedDate(saved.date)}.`,
      color: "success",
      icon: "material-symbols:check-circle",
    });

    editorOpen.value = false;
  } catch (saveError: unknown) {
    showError("Save failed", saveError, "Could not save this affirmation.");
  } finally {
    saving.value = false;
  }
};

const deleteAffirmation = async (entry: AdminAffirmation) => {
  if (deletingId.value) {
    return;
  }

  deletingId.value = entry.id;

  try {
    await $fetch(`/api/admin/affirmation/${entry.id}`, { method: "DELETE" });

    affirmations.value = list.value.filter((item) => item.id !== entry.id);
    confirmDeleteId.value = null;

    toast.add({
      title: "Affirmation deleted",
      description: `${formattedDate(entry.date)} no longer has one.`,
      color: "success",
      icon: "material-symbols:delete-outline",
    });
  } catch (deleteError: unknown) {
    showError(
      "Delete failed",
      deleteError,
      "Could not delete this affirmation.",
    );
  } finally {
    deletingId.value = null;
  }
};
</script>

<template>
  <div class="w-full space-y-8">
    <!-- Header -->
    <div
      class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="space-y-1">
        <h1
          class="text-highlighted font-display text-3xl font-semibold tracking-tight"
        >
          Affirmations
        </h1>

        <p class="text-muted text-sm">
          Review, edit, and schedule the daily line under the clock.
        </p>
      </div>

      <UButton
        v-if="!error"
        label="Add affirmation"
        icon="i-lucide-plus"
        color="neutral"
        variant="subtle"
        class="self-start sm:self-auto"
        @click="openEditor(null)"
      />
    </div>

    <div v-if="status === 'pending' && !affirmations" class="space-y-3">
      <USkeleton v-for="n in 6" :key="n" class="h-20 w-full rounded-2xl" />
    </div>

    <div
      v-else-if="error"
      class="bg-default/85 text-muted ring-default rounded-2xl p-12 text-center text-sm shadow-sm ring backdrop-blur-xl"
    >
      Affirmations couldn't be loaded. Reload the page to try again.
    </div>

    <template v-else>
      <section class="space-y-3">
        <h2 class="text-highlighted text-sm font-semibold">Today</h2>

        <div
          class="bg-default/90 ring-default flex flex-col gap-4 rounded-3xl p-6 shadow-lg ring backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0 space-y-1">
            <p class="text-muted text-xs">{{ formattedDate(today) }}</p>

            <p
              v-if="todayAffirmation"
              class="text-highlighted text-xl leading-snug font-light tracking-tight text-balance break-words"
            >
              {{ todayAffirmation.affirmation }}
            </p>

            <p v-else class="text-muted text-sm">
              Nothing scheduled, so the home page shows no affirmation.
            </p>
          </div>

          <UButton
            size="sm"
            color="neutral"
            variant="soft"
            class="shrink-0 self-start sm:self-auto"
            :icon="todayAffirmation ? 'i-lucide-pencil' : 'i-lucide-plus'"
            :label="todayAffirmation ? 'Edit' : 'Add one'"
            @click="openEditor(todayAffirmation ?? null)"
          />
        </div>
      </section>

      <section class="space-y-4">
        <div
          class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <h2 class="text-highlighted text-sm font-semibold">Schedule</h2>

          <UTabs
            v-model="filter"
            :items="filterItems"
            :content="false"
            color="neutral"
            size="sm"
            class="w-full sm:w-auto"
          />
        </div>

        <div
          v-if="!filteredAffirmations.length"
          class="bg-default/85 text-muted ring-default rounded-2xl p-10 text-center text-sm shadow-sm ring backdrop-blur-xl"
        >
          Nothing here.
        </div>

        <ul
          v-else
          class="bg-default/90 ring-default divide-default divide-y overflow-hidden rounded-2xl shadow-sm ring backdrop-blur-xl"
        >
          <li
            v-for="entry in filteredAffirmations"
            :key="entry.id"
            class="flex items-center gap-4 p-4"
          >
            <div
              class="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4"
            >
              <div class="flex shrink-0 items-center gap-2 sm:w-56">
                <p class="text-toned text-sm font-medium tabular-nums">
                  {{ dayjs(entry.date).format("ddd, MMM D") }}
                </p>

                <UBadge
                  :color="entry.date >= today ? 'primary' : 'neutral'"
                  variant="soft"
                  size="sm"
                  :label="relativeDay(entry.date)"
                />
              </div>

              <p class="text-highlighted min-w-0 flex-1 text-sm break-words">
                {{ entry.affirmation }}
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-0.5">
              <UTooltip text="Edit">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-pencil"
                  :aria-label="`Edit affirmation for ${formattedDate(entry.date)}`"
                  @click="openEditor(entry)"
                />
              </UTooltip>

              <UPopover
                :open="confirmDeleteId === entry.id"
                @update:open="
                  (open: boolean) => (confirmDeleteId = open ? entry.id : null)
                "
              >
                <UButton
                  size="sm"
                  color="error"
                  variant="ghost"
                  icon="material-symbols:delete-outline"
                  :aria-label="`Delete affirmation for ${formattedDate(entry.date)}`"
                  :loading="deletingId === entry.id"
                />

                <template #content>
                  <div class="w-64 p-4">
                    <p class="text-highlighted text-sm font-medium">
                      Delete affirmation for {{ formattedDate(entry.date) }}?
                    </p>

                    <p class="text-muted mt-1 text-xs">
                      This cannot be undone.
                      <template v-if="entry.date >= today">
                        The scheduled job may write a new one for this day.
                      </template>
                    </p>

                    <div class="mt-3 flex justify-end gap-2">
                      <UButton
                        label="Cancel"
                        color="neutral"
                        size="xs"
                        variant="soft"
                        @click="confirmDeleteId = null"
                      />

                      <UButton
                        label="Delete"
                        color="error"
                        size="xs"
                        variant="solid"
                        :loading="deletingId === entry.id"
                        @click="deleteAffirmation(entry)"
                      />
                    </div>
                  </div>
                </template>
              </UPopover>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <UModal
      v-model:open="editorOpen"
      :title="editing ? 'Edit affirmation' : 'Add affirmation'"
      :description="
        editing
          ? formattedDate(editing.date)
          : 'Each day shows one affirmation.'
      "
      :dismissible="!saving"
    >
      <template #body>
        <form id="affirmation-form" class="space-y-4" @submit.prevent="save">
          <UFormField
            v-if="!editing"
            label="Date"
            :error="dateTaken && 'That day already has an affirmation.'"
          >
            <UInput
              v-model="form.date"
              type="date"
              :min="today"
              class="w-full"
            />
          </UFormField>

          <UFormField
            label="Affirmation"
            :hint="`${form.affirmation.length}/${AFFIRMATION_MAX_LENGTH}`"
          >
            <UTextarea
              v-model="form.affirmation"
              :maxlength="AFFIRMATION_MAX_LENGTH"
              :rows="3"
              :disabled="suggesting"
              autofocus
              class="w-full"
              @keydown.enter.prevent="save"
            />
          </UFormField>
        </form>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-between gap-3">
          <UButton
            label="Suggest"
            icon="i-lucide-sparkles"
            color="neutral"
            variant="ghost"
            :loading="suggesting"
            :disabled="saving"
            @click="suggest"
          />

          <UButton
            type="submit"
            form="affirmation-form"
            label="Save"
            icon="i-lucide-check"
            color="neutral"
            variant="solid"
            :loading="saving"
            :disabled="!canSave"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
