<script setup lang="ts">
defineProps<{
  icon: string;
  title: string;
  description?: string;
}>();

defineEmits<{ close: [] }>();
</script>

<template>
  <div class="flex w-full items-center gap-3">
    <div
      class="bg-elevated ring-default flex size-10 shrink-0 items-center justify-center rounded-lg ring"
    >
      <UIcon :name="icon" class="text-highlighted size-5" />
    </div>

    <div class="min-w-0 flex-1">
      <h2 class="text-highlighted truncate text-base font-semibold">
        {{ title }}
      </h2>
      <p v-if="description" class="text-muted truncate text-sm">
        {{ description }}
      </p>
    </div>

    <slot name="actions" />

    <UButton
      icon="i-lucide-x"
      color="neutral"
      variant="ghost"
      size="sm"
      aria-label="Close"
      class="-me-1.5"
      @click="$emit('close')"
    />
  </div>
</template>
