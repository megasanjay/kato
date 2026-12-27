<script setup lang="ts">
export interface TabItem {
  label: string;
  value: string;
  icon: string;
}

// `bar` is the edge the tab buttons sit on. Use the edge the panel is anchored
// to, so they don't move when tabs of different heights are swapped. The bottom
// bar is dimmed until hovered or focused; the top one doubles as the panel's
// heading. The bottom panel is also kept short, so it stays secondary to the
// clock above it.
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

const activeLabel = computed(
  () => props.items.find((item) => item.value === activeTab.value)?.label,
);
</script>

<template>
  <div
    class="relative w-full"
    :class="{ 'flex flex-col-reverse gap-3': bar === 'top' }"
  >
    <div
      class="scroll-wrapper -mx-1 overflow-y-scroll px-1 pb-6"
      :class="
        bar === 'top'
          ? 'max-h-[calc(5/12*100vh-3rem)]'
          : 'max-h-[min(calc(5/12*100vh),16rem)]'
      "
    >
      <slot :active-tab="activeTab" />
    </div>

    <div
      :class="
        bar === 'top'
          ? 'flex items-center justify-between gap-3'
          : 'absolute top-full left-0 z-10 w-full opacity-60 transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100'
      "
    >
      <Transition v-if="bar === 'top'" name="fast-fade-blur" mode="out-in">
        <h2
          :key="activeTab"
          class="text-fg font-display text-2xl leading-none font-semibold tracking-tight"
        >
          {{ activeLabel }}
        </h2>
      </Transition>

      <div
        class="flex items-start"
        :class="bar === 'top' ? '-mr-2 justify-end' : '-ml-2 justify-start'"
      >
        <!-- In the bottom bar the active tab shows its name inline. The top bar
             stays icon-only, as the heading beside it names the active tab. -->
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
  /* Long lists fade out instead of being cut off. The pb-6 matches the fade, so
     the last row is fully visible once scrolled to the end. */
  mask-image: linear-gradient(to bottom, #000 calc(100% - 1.5rem), transparent);
}

.scroll-wrapper::-webkit-scrollbar {
  display: none;
}
</style>
