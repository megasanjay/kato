<script setup lang="ts">
export interface TabItem {
  label: string;
  value: string;
  icon: string;
}

const props = defineProps<{
  items: TabItem[];
  modelValue?: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const activeTab = computed({
  get: () => props.modelValue ?? props.items[0]?.value ?? "",
  set: (val) => emit("update:modelValue", val),
});
</script>

<template>
  <div class="relative w-full">
    <div
      class="scroll-wrapper -mx-1 max-h-[calc(5/12*100vh)] overflow-y-scroll px-1"
    >
      <slot :active-tab="activeTab" />
    </div>

    <div
      class="absolute top-full left-0 z-10 w-full pt-2 opacity-0 transition-opacity duration-300 hover:pointer-events-auto hover:opacity-100"
    >
      <div class="border-fg/20 w-full border-b" />

      <div class="mt-2 -ml-2 flex items-start justify-start">
        <!-- The active tab shows its name inline; the rest stay icon-only. -->
        <button
          v-for="item in items"
          :key="item.value"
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
