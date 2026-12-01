<script setup lang="ts">
import { faker } from "@faker-js/faker";

interface Note {
  id: string;
  title: string;
  content: string;
}

const { loggedIn } = useUserSession();
const toast = useToast();
const config = useRuntimeConfig();
const limits = config.public.limits;

const ITEM_LIMIT = limits.itemLimit;
const ITEM_WARN_THRESHOLD = limits.itemWarnThreshold;
const NOTE_MAX_LENGTH = limits.text.noteMaxLength;
const NOTE_TITLE_MAX_LENGTH = limits.text.titleMaxLength;

const { data, error } = await useFetch<Note[]>("/api/note");

if (error.value) {
  console.error("Error fetching notes:", error.value);
}

const notes = ref<Note[]>(data.value ?? []);

const newContent = ref("");
const newTitle = ref("");
const isAdding = ref(false);

const noteAtLimit = computed(() => newContent.value.length >= NOTE_MAX_LENGTH);
const titleAtLimit = computed(
  () => newTitle.value.length >= NOTE_TITLE_MAX_LENGTH,
);

const randomTitle = () =>
  `${faker.word.adjective()}-${faker.word.noun()}-${faker.word.verb()}`;

const displayTitle = (note: Note) => note.title?.trim() || "Untitled note";

const preview = (note: Note) =>
  note.content.replace(/\s+/g, " ").trim().slice(0, 72);

const limitToast = () =>
  toast.add({
    title: "Limit reached",
    description: `You've reached the ${ITEM_LIMIT} note limit. Delete some to add more.`,
    color: "error",
  });

const addNote = async () => {
  const content = newContent.value.trim();

  if (!content) return;

  if (notes.value.length >= ITEM_LIMIT) {
    limitToast();
    return;
  }

  const title = newTitle.value.trim() || randomTitle();

  isAdding.value = true;

  try {
    const created = await $fetch<Note>("/api/note", {
      method: "POST",
      body: { title, content },
    });

    notes.value.push(created);
    newTitle.value = "";
    newContent.value = "";

    const count = notes.value.length;

    if (count >= ITEM_LIMIT) {
      limitToast();
    } else if (count >= ITEM_WARN_THRESHOLD) {
      toast.add({
        title: "Approaching limit",
        description: `You have ${count}/${ITEM_LIMIT} notes.`,
        color: "warning",
      });
    }
  } catch (e) {
    toast.add({
      title: "Couldn't add note",
      description: "Something went wrong. Please try again.",
      color: "error",
    });
    console.error("Failed to add note:", e);
  } finally {
    isAdding.value = false;
  }
};

const deleteNote = async (id: string) => {
  const index = notes.value.findIndex((n) => n.id === id);

  if (index === -1) return;

  const removed = notes.value[index]!;
  notes.value.splice(index, 1);

  try {
    await $fetch(`/api/note/${id}`, { method: "DELETE" });
  } catch (e) {
    notes.value.splice(index, 0, removed);
    console.error("Failed to delete note:", e);
  }
};

// ---- Note modal (view, copy and edit) ----

const selectedId = ref<string | null>(null);
const selectedNote = computed(
  () => notes.value.find((n) => n.id === selectedId.value) ?? null,
);
const isModalOpen = computed({
  get: () => selectedNote.value !== null,
  set: (open) => {
    if (!open) selectedId.value = null;
  },
});

const isEditing = ref(false);
const isSaving = ref(false);
const editForm = reactive({ title: "", content: "" });

const openNote = (note: Note) => {
  isEditing.value = false;
  selectedId.value = note.id;
};

const startEditing = () => {
  if (!selectedNote.value) return;

  editForm.title = selectedNote.value.title;
  editForm.content = selectedNote.value.content;
  isEditing.value = true;
};

const hasEdits = computed(() => {
  const note = selectedNote.value;

  if (!note) return false;

  return (
    editForm.title.trim() !== note.title ||
    editForm.content.trim() !== note.content
  );
});

const saveNote = async () => {
  const note = selectedNote.value;
  const title = editForm.title.trim();
  const content = editForm.content.trim();

  if (!note || !content || !hasEdits.value) return;

  isSaving.value = true;

  try {
    const updated = await $fetch<Note>(`/api/note/${note.id}`, {
      method: "PATCH",
      body: { title: title || randomTitle(), content },
    });

    Object.assign(note, updated);
    isEditing.value = false;
  } catch (e) {
    toast.add({
      title: "Couldn't save note",
      description: "Something went wrong. Please try again.",
      color: "error",
    });
    console.error("Failed to update note:", e);
  } finally {
    isSaving.value = false;
  }
};

const noteStats = computed(() => {
  const content = selectedNote.value?.content ?? "";
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return `${words} ${words === 1 ? "word" : "words"} · ${content.length} characters`;
});

const deleteSelected = () => {
  const id = selectedId.value;

  if (!id) return;

  selectedId.value = null;
  deleteNote(id);
};

const copied = ref(false);

const copyContent = async () => {
  if (!selectedNote.value) return;

  try {
    await navigator.clipboard.writeText(selectedNote.value.content);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch (e) {
    toast.add({
      title: "Copy failed",
      description: "Your browser blocked clipboard access.",
      color: "error",
    });
    console.error("Failed to copy note:", e);
  }
};

const onInputKeydown = (e: KeyboardEvent) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    addNote();
  }
};
</script>

<template>
  <div>
    <TabLoginPrompt v-if="!loggedIn" />

    <div v-else class="flex flex-col gap-3">
      <div class="border-fg/15 flex items-start gap-3 border-b pb-2">
        <div class="flex-1 space-y-2">
          <div class="flex items-center gap-3">
            <input
              v-model="newTitle"
              type="text"
              placeholder="Title (optional)"
              :maxlength="NOTE_TITLE_MAX_LENGTH"
              class="text-fg/85 placeholder-fg/70 min-w-0 flex-1 bg-transparent text-sm outline-none disabled:cursor-not-allowed disabled:opacity-30"
              :disabled="isAdding"
            />

            <span
              v-if="newTitle.length > 0"
              class="text-xs tabular-nums transition-colors"
              :class="titleAtLimit ? 'text-red-400/70' : 'text-fg/45'"
              >{{ newTitle.length }}/{{ NOTE_TITLE_MAX_LENGTH }}</span
            >

            <span
              v-else-if="notes.length > 0"
              class="text-fg/45 text-xs tabular-nums"
              >{{ notes.length }}
              {{ notes.length === 1 ? "note" : "notes" }}</span
            >
          </div>

          <div class="flex items-end gap-3">
            <textarea
              v-model="newContent"
              placeholder="Add a note..."
              :maxlength="NOTE_MAX_LENGTH"
              rows="2"
              class="text-fg/85 placeholder-fg/70 min-w-0 flex-1 resize-none bg-transparent text-sm outline-none disabled:cursor-not-allowed disabled:opacity-30"
              :disabled="isAdding"
              @keydown="onInputKeydown"
            />

            <span
              v-if="newContent.length > 0"
              class="text-xs tabular-nums transition-colors"
              :class="noteAtLimit ? 'text-red-400/70' : 'text-fg/45'"
              >{{ newContent.length }}/{{ NOTE_MAX_LENGTH }}</span
            >
          </div>
        </div>

        <UTooltip text="Add note · Shift+Enter for a new line">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 mt-0.5 cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="isAdding || !newContent.trim()"
            @click="addNote"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
          </button>
        </UTooltip>
      </div>

      <UModal v-model:open="isModalOpen">
        <template #header="{ close }">
          <TabModalHeader
            :icon="isEditing ? 'i-lucide-pencil-line' : 'i-lucide-sticky-note'"
            :title="
              isEditing
                ? 'Edit note'
                : selectedNote
                  ? displayTitle(selectedNote)
                  : ''
            "
            :description="isEditing ? 'Update the title or text.' : noteStats"
            @close="close"
          />
        </template>

        <template #body>
          <div v-if="isEditing" class="space-y-4">
            <UFormField
              label="Title"
              :hint="`${editForm.title.length}/${NOTE_TITLE_MAX_LENGTH}`"
            >
              <UInput
                v-model="editForm.title"
                :maxlength="NOTE_TITLE_MAX_LENGTH"
                placeholder="Untitled note"
                class="w-full"
                autofocus
              />
            </UFormField>

            <UFormField
              label="Note"
              :hint="`${editForm.content.length}/${NOTE_MAX_LENGTH}`"
            >
              <UTextarea
                v-model="editForm.content"
                :maxlength="NOTE_MAX_LENGTH"
                :rows="6"
                autoresize
                class="w-full"
              />
            </UFormField>
          </div>

          <div
            v-else
            class="bg-elevated/50 ring-default max-h-[50vh] overflow-y-auto rounded-lg p-4 ring"
          >
            <p
              class="text-default text-sm leading-relaxed break-words whitespace-pre-wrap"
            >
              {{ selectedNote?.content }}
            </p>
          </div>
        </template>

        <template #footer>
          <div
            v-if="isEditing"
            class="flex w-full items-center justify-between gap-3"
          >
            <UButton
              label="Cancel"
              color="neutral"
              variant="ghost"
              @click="isEditing = false"
            />

            <UButton
              label="Save changes"
              icon="i-lucide-check"
              color="neutral"
              variant="solid"
              :loading="isSaving"
              :disabled="isSaving || !editForm.content.trim() || !hasEdits"
              @click="saveNote"
            />
          </div>

          <div v-else class="flex w-full items-center justify-between gap-3">
            <UButton
              label="Delete"
              icon="material-symbols:delete"
              color="error"
              variant="ghost"
              @click="deleteSelected"
            />

            <div class="flex items-center gap-3">
              <UButton
                :label="copied ? 'Copied' : 'Copy'"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                color="neutral"
                variant="outline"
                @click="copyContent"
              />

              <UButton
                label="Edit"
                icon="i-lucide-pencil"
                color="neutral"
                variant="solid"
                @click="startEditing"
              />
            </div>
          </div>
        </template>
      </UModal>

      <TransitionGroup
        name="note-item"
        tag="ul"
        class="relative flex flex-col gap-3"
      >
        <li
          v-for="note in notes"
          :key="note.id"
          class="group/item flex items-start gap-3"
        >
          <button
            type="button"
            class="min-w-0 flex-1 cursor-pointer text-left"
            @click="openNote(note)"
          >
            <p
              class="text-fg/80 group-hover/item:text-fg/95 truncate text-sm transition-colors"
            >
              {{ displayTitle(note) }}
            </p>

            <p
              class="text-fg/55 group-hover/item:text-fg/70 truncate text-xs transition-colors"
            >
              {{ preview(note) }}
            </p>
          </button>

          <button
            type="button"
            class="text-fg/0 group-hover/item:text-fg/45 hover:!text-fg/70 mt-0.5 shrink-0 cursor-pointer transition-colors"
            @click="deleteNote(note.id)"
          >
            <UIcon name="material-symbols:delete" class="size-3.5" />
          </button>
        </li>
      </TransitionGroup>

      <p v-if="notes.length === 0" class="text-fg/45 text-sm">
        No notes yet. Jot one down above!
      </p>
    </div>
  </div>
</template>

<style scoped>
.note-item-move,
.note-item-enter-active,
.note-item-leave-active {
  transition: all 0.25s ease;
}

.note-item-enter-from,
.note-item-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.note-item-leave-active {
  position: absolute;
  width: 100%;
}
</style>
