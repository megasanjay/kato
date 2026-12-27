<script setup lang="ts">
interface Todo {
  id: string;
  content: string;
  isCompleted: boolean;
}

const { loggedIn } = useUserSession();
const toast = useToast();
const config = useRuntimeConfig();
const limits = config.public.limits;

const ITEM_LIMIT = limits.itemLimit;
const ITEM_WARN_THRESHOLD = limits.itemWarnThreshold;
const TODO_MAX_LENGTH = limits.text.todoMaxLength;

const { data, error } = await useFetch<Todo[]>("/api/todo");

if (error.value) {
  console.error("Error fetching todos:", error.value);
}

const todos = ref<Todo[]>(data.value ?? []);

const completedCount = computed(
  () => todos.value.filter((t) => t.isCompleted).length,
);

const newContent = ref("");
const isAdding = ref(false);
const isClearingCompleted = ref(false);

const todoAtLimit = computed(() => newContent.value.length >= TODO_MAX_LENGTH);

const limitToast = () =>
  toast.add({
    title: "Limit reached",
    description: `You've reached the ${ITEM_LIMIT} task limit. Delete some to add more.`,
    color: "error",
  });

const addTodo = async () => {
  const content = newContent.value.trim();

  if (!content || isAdding.value) return;

  if (todos.value.length >= ITEM_LIMIT) {
    limitToast();
    return;
  }

  isAdding.value = true;

  try {
    const created = await $fetch<Todo>("/api/todo", {
      method: "POST",
      body: { content },
    });

    todos.value.push(created);
    newContent.value = "";

    const count = todos.value.length;

    if (count >= ITEM_LIMIT) {
      limitToast();
    } else if (count >= ITEM_WARN_THRESHOLD) {
      toast.add({
        title: "Approaching limit",
        description: `You have ${count}/${ITEM_LIMIT} tasks.`,
        color: "warning",
      });
    }
  } catch (e) {
    toast.add({
      title: "Couldn't add task",
      description: "Something went wrong. Please try again.",
      color: "error",
    });
    console.error("Failed to add todo:", e);
  } finally {
    isAdding.value = false;
  }
};

const toggleTodo = async (todo: Todo) => {
  const previous = todo.isCompleted;
  todo.isCompleted = !previous;

  try {
    await $fetch(`/api/todo/${todo.id}`, {
      method: "PATCH",
      body: { isCompleted: todo.isCompleted },
    });
  } catch (e) {
    todo.isCompleted = previous;
    console.error("Failed to toggle todo:", e);
  }
};

const deleteTodo = async (id: string) => {
  const index = todos.value.findIndex((t) => t.id === id);

  if (index === -1) return;

  const removed = todos.value[index]!;
  todos.value.splice(index, 1);

  try {
    await $fetch(`/api/todo/${id}`, { method: "DELETE" });
  } catch (e) {
    todos.value.splice(index, 0, removed);
    console.error("Failed to delete todo:", e);
  }
};

const clearCompletedTodos = async () => {
  if (isClearingCompleted.value || completedCount.value === 0) return;

  const previousTodos = [...todos.value];

  isClearingCompleted.value = true;
  todos.value = todos.value.filter((todo) => !todo.isCompleted);

  try {
    await $fetch("/api/todo/completed", { method: "DELETE" });
  } catch (e) {
    todos.value = previousTodos;
    console.error("Failed to clear completed todos:", e);
  } finally {
    isClearingCompleted.value = false;
  }
};

const editingId = ref<string | null>(null);
const editingContent = ref("");

const startEditing = (todo: Todo) => {
  editingId.value = todo.id;
  editingContent.value = todo.content;
};

const saveEditing = async (todo: Todo) => {
  const content = editingContent.value.trim();
  editingId.value = null;

  if (!content || content === todo.content) return;

  const previous = todo.content;
  todo.content = content;

  try {
    await $fetch(`/api/todo/${todo.id}`, {
      method: "PATCH",
      body: { content },
    });
  } catch (e) {
    todo.content = previous;
    console.error("Failed to edit todo:", e);
  }
};

// Touch screens have no double-click, so a single tap on a task edits it.
const isCoarsePointer = useCoarsePointer();

const onTaskTap = (todo: Todo) => {
  if (isCoarsePointer.value) startEditing(todo);
};

// Focuses the edit field as it appears (the autofocus attribute only applies
// on page load).
const vFocus = { mounted: (el: HTMLElement) => el.focus() };

const onEditKeydown = (e: KeyboardEvent, todo: Todo) => {
  if (e.key === "Enter") saveEditing(todo);
  if (e.key === "Escape") editingId.value = null;
};
</script>

<template>
  <div>
    <TabLoginPrompt v-if="!loggedIn" />

    <div v-else class="flex flex-col gap-3">
      <!-- A form, so Enter (or a phone keyboard's Go/Return key) submits it
           exactly like the plus button. -->
      <form
        class="border-fg/15 flex items-center gap-3 border-b pb-2"
        @submit.prevent="addTodo"
      >
        <input
          v-model="newContent"
          type="text"
          placeholder="Add a task..."
          :maxlength="TODO_MAX_LENGTH"
          class="text-fg/85 placeholder-fg/70 flex-1 bg-transparent text-sm outline-none read-only:opacity-50"
          :readonly="isAdding"
          enterkeyhint="enter"
        />

        <span
          v-if="newContent.length > 0"
          class="text-xs tabular-nums transition-colors"
          :class="todoAtLimit ? 'text-red-400/70' : 'text-fg/45'"
          >{{ newContent.length }}/{{ TODO_MAX_LENGTH }}</span
        >

        <span
          v-else-if="todos.length > 0"
          class="text-fg/45 text-xs tabular-nums"
          >{{ completedCount }}/{{ todos.length }} done</span
        >

        <button
          type="submit"
          aria-label="Add"
          class="text-fg/50 hover:text-fg/80 touch-hit flex cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
          :disabled="isAdding || !newContent.trim()"
        >
          <UIcon name="i-lucide-plus" class="size-4" />
        </button>

        <UTooltip v-if="completedCount > 0" text="Clear completed tasks">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 touch-hit flex cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="isClearingCompleted"
            @click="clearCompletedTodos"
          >
            <UIcon name="i-lucide-list-x" class="size-4" />
          </button>
        </UTooltip>
      </form>

      <TransitionGroup
        name="todo-item"
        tag="ul"
        class="relative flex flex-col gap-2 pointer-coarse:gap-3.5"
      >
        <li
          v-for="todo in todos"
          :key="todo.id"
          class="group/item flex items-center gap-3"
        >
          <button
            type="button"
            class="touch-hit flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors pointer-coarse:size-5"
            :class="
              todo.isCompleted
                ? 'border-fg/40 bg-fg/20'
                : 'border-fg/20 hover:border-fg/40'
            "
            @click="toggleTodo(todo)"
          >
            <UIcon
              v-if="todo.isCompleted"
              name="i-lucide-check"
              class="text-fg/80 size-2.5"
            />
          </button>

          <input
            v-if="editingId === todo.id"
            v-model="editingContent"
            type="text"
            :maxlength="TODO_MAX_LENGTH"
            v-focus
            class="text-fg/85 border-fg/20 min-w-0 flex-1 border-b bg-transparent text-sm outline-none"
            @keydown="onEditKeydown($event, todo)"
            @blur="saveEditing(todo)"
          />
          <span
            v-else
            class="min-w-0 flex-1 cursor-text text-sm break-words transition-colors"
            :class="todo.isCompleted ? 'text-fg/45 line-through' : 'text-fg/80'"
            @click="onTaskTap(todo)"
            @dblclick="startEditing(todo)"
          >
            {{ todo.content }}
          </span>

          <button
            type="button"
            class="text-fg/0 group-hover/item:text-fg/45 hover:!text-fg/70 pointer-coarse:text-fg/35 touch-hit cursor-pointer transition-colors"
            @click="deleteTodo(todo.id)"
          >
            <UIcon name="material-symbols:delete" class="size-3.5" />
          </button>
        </li>
      </TransitionGroup>

      <p v-if="todos.length === 0" class="text-fg/45 text-sm">
        You've caught up with all your tasks!
      </p>
    </div>
  </div>
</template>

<style scoped>
.todo-item-move,
.todo-item-enter-active,
.todo-item-leave-active {
  transition: all 0.25s ease;
}

.todo-item-enter-from,
.todo-item-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.todo-item-leave-active {
  position: absolute;
  width: 100%;
}
</style>
