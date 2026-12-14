<script setup lang="ts">
const props = defineProps<{
  imageUrl: string;
  focalY: number;
  saving?: boolean;
}>();

const emit = defineEmits<{ save: [focalY: number] }>();

const open = defineModel<boolean>("open", { required: true });

const SCREENS = [
  { label: "Ultrawide (21:9)", aspectRatio: "21 / 9" },
  { label: "Super ultrawide (32:9)", aspectRatio: "32 / 9" },
  { label: "Standard (16:9)", aspectRatio: "16 / 9" },
];

// Edited locally so dragging doesn't send a request per step. The parent mounts
// the modal fresh for each wallpaper, so this never needs to follow the prop.
const draft = ref(props.focalY);
</script>

<template>
  <UModal
    v-model:open="open"
    title="Adjust crop"
    description="Choose which part of the photo stays in view on wide screens."
    :ui="{ content: 'sm:max-w-2xl', footer: 'justify-end' }"
  >
    <template #body>
      <div class="space-y-5">
        <div class="space-y-2">
          <USlider
            v-model="draft"
            :min="0"
            :max="100"
            color="neutral"
            aria-label="Vertical focal point"
          />

          <div class="text-muted flex justify-between text-xs">
            <span>Top</span>
            <span class="tabular-nums">{{ draft }}%</span>
            <span>Bottom</span>
          </div>
        </div>

        <figure
          v-for="screen in SCREENS"
          :key="screen.label"
          class="space-y-1.5"
        >
          <figcaption class="text-toned text-xs font-medium">
            {{ screen.label }}
          </figcaption>

          <img
            :src="imageUrl"
            alt=""
            class="bg-elevated w-full rounded-lg object-cover"
            :style="{
              aspectRatio: screen.aspectRatio,
              objectPosition: wallpaperObjectPosition(draft),
            }"
          />
        </figure>
      </div>
    </template>

    <template #footer>
      <UButton
        label="Reset to center"
        color="neutral"
        variant="ghost"
        class="mr-auto"
        :disabled="draft === DEFAULT_WALLPAPER_FOCAL_Y"
        @click="draft = DEFAULT_WALLPAPER_FOCAL_Y"
      />

      <UButton
        label="Cancel"
        color="neutral"
        variant="soft"
        @click="open = false"
      />

      <UButton
        label="Save"
        color="neutral"
        :loading="saving"
        :disabled="draft === focalY"
        @click="emit('save', draft)"
      />
    </template>
  </UModal>
</template>
