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

const notes = ref<Note[]>(data.value ?? []);

if (error.value) {
  console.error("Error fetching notes:", error.value);
}

const newContent = ref("");
const newTitle = ref("");
const isAdding = ref(false);

const noteCharCount = computed(() => newContent.value.length);
const noteAtLimit = computed(() => noteCharCount.value >= NOTE_MAX_LENGTH);
const titleCharCount = computed(() => newTitle.value.length);
const titleAtLimit = computed(
  () => titleCharCount.value >= NOTE_TITLE_MAX_LENGTH,
);

const randomTitle = () =>
  `${faker.word.adjective()}-${faker.word.noun()}-${faker.word.verb()}`;

const getDisplayTitle = (note: Note) => {
  return note.title?.trim() || "Untitled note";
};

const getPreview = (note: Note) => {
  const normalized = note.content.replace(/\s+/g, " ").trim();

  return normalized.slice(0, 72);
};

const addNote = async () => {
  const content = newContent.value.trim();

  if (!content) return;

  if (notes.value.length >= ITEM_LIMIT) {
    toast.add({
      title: "Limit reached",
      description: `You've reached the ${ITEM_LIMIT} note limit. Delete some to add more.`,
      color: "error",
    });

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
      toast.add({
        title: "Limit reached",
        description: `You've reached the ${ITEM_LIMIT} note limit. Delete some to add more.`,
        color: "error",
      });
    } else if (count >= ITEM_WARN_THRESHOLD) {
      toast.add({
        title: "Approaching limit",
        description: `You have ${count}/${ITEM_LIMIT} notes.`,
        color: "warning",
      });
    }
  } catch (e) {
    toast.add({
      title: "Limit reached",
      description: `You've reached the ${ITEM_LIMIT} note limit. Delete some to add more.`,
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

const selectedNote = ref<Note | null>(null);
const isModalOpen = ref(false);

const openNote = (note: Note) => {
  selectedNote.value = note;
  isModalOpen.value = true;
};

const copied = ref(false);

const copyContent = async () => {
  if (!selectedNote.value) return;
  await navigator.clipboard.writeText(selectedNote.value.content);
  copied.value = true;
  setTimeout(() => (copied.value = false), 2000);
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
    <p v-if="!loggedIn" class="text-fg/60 text-sm leading-relaxed">
      This feature is only available to logged-in users. <br />
      Please
      <NuxtLink
        to="/login"
        class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
        >log in</NuxtLink
      >
      or
      <NuxtLink
        to="/signup"
        class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
        >sign up</NuxtLink
      >
      for access to this feature!
    </p>

    <div v-else class="flex flex-col gap-3">
      <div class="border-fg/15 flex items-start gap-3 border-b pb-2">
        <div class="flex-1 space-y-2">
          <div class="relative">
            <input
              v-model="newTitle"
              type="text"
              placeholder="Title (optional)"
              :maxlength="NOTE_TITLE_MAX_LENGTH"
              class="text-fg/85 placeholder-fg/70 w-full bg-transparent text-sm outline-none disabled:cursor-not-allowed disabled:opacity-30"
              :disabled="isAdding"
            />

            <div class="absolute right-0 bottom-0 mt-1 flex justify-end">
              <span
                v-if="newTitle.length > 0"
                class="text-xs transition-colors"
                :class="titleAtLimit ? 'text-red-400/70' : 'text-fg/45'"
                >{{ titleCharCount }}/{{ NOTE_TITLE_MAX_LENGTH }}</span
              >
            </div>
          </div>

          <div class="relative">
            <textarea
              v-model="newContent"
              placeholder="Add a note..."
              :maxlength="NOTE_MAX_LENGTH"
              rows="2"
              class="text-fg/85 placeholder-fg/70 w-full resize-none bg-transparent text-sm outline-none disabled:cursor-not-allowed disabled:opacity-30"
              :disabled="isAdding"
              @keydown="onInputKeydown"
            />

            <div class="absolute right-0 bottom-0 mt-1 flex justify-end">
              <span
                v-if="newContent.length > 0"
                class="text-xs transition-colors"
                :class="noteAtLimit ? 'text-red-400/70' : 'text-fg/45'"
                >{{ noteCharCount }}/{{ NOTE_MAX_LENGTH }}</span
              >
            </div>
          </div>
        </div>

        <div class="mt-1 flex flex-col items-end gap-1">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="isAdding || !newContent.trim()"
            @click="addNote"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
          </button>
        </div>
      </div>

      <UModal
        v-model:open="isModalOpen"
        :title="selectedNote ? getDisplayTitle(selectedNote) : ''"
      >
        <template #body>
          <p class="text-default text-sm leading-relaxed whitespace-pre-wrap">
            {{ selectedNote?.content }}
          </p>
        </template>

        <template #footer>
          <button
            type="button"
            class="flex items-center gap-1.5 text-sm transition-colors"
            :class="
              copied ? 'text-highlighted' : 'text-muted hover:text-highlighted'
            "
            @click="copyContent"
          >
            <UIcon
              :name="copied ? 'i-lucide-check' : 'i-lucide-copy'"
              class="size-3.5"
            />
            {{ copied ? "Copied" : "Copy" }}
          </button>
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
              {{ getDisplayTitle(note) }}
            </p>

            <p
              class="text-fg/55 group-hover/item:text-fg/70 truncate text-xs transition-colors"
            >
              {{ getPreview(note) }}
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
        No notes yet. Add one above!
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
