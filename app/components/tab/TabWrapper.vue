<script setup lang="ts">
export interface TabItem {
  label: string;
  value: string;
  icon: string;
}

// `bar` is the edge the tab buttons sit on. Use the edge the panel is anchored
// to, so they don't move when tabs of different heights are swapped. The bottom
// bar is dimmed until hovered or focused; the top one is right-aligned, for the
// top right corner.
const props = withDefaults(
  defineProps<{
    items: TabItem[];
    modelValue?: string;
    bar?: "top" | "bottom";
  }>(),
  { modelValue: undefined, bar: "bottom" },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const activeTab = computed({
  get: () => props.modelValue ?? props.items[0]?.value ?? "",
  set: (val) => emit("update:modelValue", val),
});
</script>

<template>
  <div
    class="relative w-full"
    :class="{ 'flex flex-col-reverse gap-3': bar === 'top' }"
  >
    <div
      class="scroll-wrapper -mx-1 overflow-y-scroll px-1"
      :class="
        bar === 'top'
          ? 'max-h-[calc(5/12*100vh-3rem)]'
          : 'max-h-[calc(5/12*100vh)]'
      "
    >
      <slot :active-tab="activeTab" />
    </div>

    <div
      :class="
        bar === 'top'
          ? ''
          : 'absolute top-full left-0 z-10 w-full pt-2 opacity-60 transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100'
      "
    >
      <div
        class="flex items-start"
        :class="bar === 'top' ? '-mr-2 justify-end' : '-ml-2 justify-start'"
      >
        <!-- In the bottom bar the active tab shows its name inline. The top bar
             stays icon-only, with names in tooltips. -->
        <UTooltip
          v-for="item in items"
          :key="item.value"
          :text="item.label"
          :disabled="bar === 'bottom'"
        >
          <button
            type="button"
            :aria-label="item.label"
            :aria-pressed="activeTab === item.value"
            class="flex cursor-pointer items-center border-b-2 px-2 py-1 transition-colors"
            :class="
              activeTab === item.value
                ? 'border-fg/40 text-fg/80'
                : 'text-fg/50 hover:text-fg/70 border-transparent'
            "
            @click="activeTab = item.value"
          >
            <UIcon :name="item.icon" class="size-4 shrink-0" />

            <!-- 0fr -> 1fr grid columns animates the label's width open/closed. -->
            <span
              v-if="bar === 'bottom'"
              class="grid transition-[grid-template-columns,opacity] duration-300 ease-out"
              :class="
                activeTab === item.value
                  ? 'grid-cols-[1fr] opacity-100'
                  : 'grid-cols-[0fr] opacity-0'
              "
            >
              <span class="overflow-hidden pl-1.5 text-xs whitespace-nowrap">
                {{ item.label }}
              </span>
            </span>
          </button>
        </UTooltip>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scroll-wrapper {
  scrollbar-width: none;
}

.scroll-wrapper::-webkit-scrollbar {
  display: none;
}
</style>
