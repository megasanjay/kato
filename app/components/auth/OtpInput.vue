<script setup lang="ts">
// Six-digit authenticator code input; exposes the code as a single string.
const code = defineModel<string>({ default: "" });

const emit = defineEmits<{ complete: [code: string] }>();

withDefaults(defineProps<{ autofocus?: boolean; disabled?: boolean }>(), {
  autofocus: false,
  disabled: false,
});

const digits = computed({
  get: () => code.value.split(""),
  set: (value: string[]) => {
    code.value = value.join("");
  },
});
</script>

<template>
  <UPinInput
    v-model="digits"
    :length="6"
    type="number"
    otp
    size="lg"
    :autofocus="autofocus"
    :disabled="disabled"
    @complete="(value) => emit('complete', value.join(''))"
  />
</template>
