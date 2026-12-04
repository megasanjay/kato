<script setup lang="ts">
// Forgot-password page: resets the password after the user confirms a code
// from their authenticator app. Only works with two-factor auth set up.
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

const { loggedIn } = useUserSession();

if (loggedIn.value) {
  await navigateTo("/profile");
}

useSeoMeta({
  title: "Forgot password",
});

const toast = useToast();
const loading = ref(false);
const showPassword = ref(false);

const schema = z
  .object({
    username: z.string().min(1, "Username is required"),
    code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
    newPassword: z
      .string()
      .min(8, "Must be at least 8 characters")
      .max(256, "Must be at most 256 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type Schema = z.output<typeof schema>;

const state = reactive({
  username: "",
  code: "",
  newPassword: "",
  confirmPassword: "",
});

async function onSubmit(event: FormSubmitEvent<Schema>) {
  loading.value = true;

  await $fetch("/api/auth/forgot-password", {
    method: "POST",
    body: {
      username: event.data.username,
      code: event.data.code,
      newPassword: event.data.newPassword,
    },
  })
    .then(async () => {
      toast.add({
        title: "Password updated",
        description: "You can now log in with your new password.",
        icon: "material-symbols:check-circle-outline",
      });

      await navigateTo("/login");
    })
    .catch((error) => {
      state.code = "";

      toast.add({
        title: "Couldn't reset password",
        color: "error",
        description: error.data?.statusMessage,
        icon: "material-symbols:error",
      });
    })
    .finally(() => {
      loading.value = false;
    });
}
</script>

<template>
  <div
    class="relative flex h-full flex-col overflow-y-auto px-4 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+4rem)]"
  >
    <UButton
      icon="i-heroicons-home"
      label="Home"
      to="/"
      color="neutral"
      variant="outline"
      class="bg-default/80 absolute top-[calc(env(safe-area-inset-top)+1.25rem)] left-1/2 -translate-x-1/2 backdrop-blur-xl"
    />

    <UCard
      class="bg-default/90 m-auto w-full max-w-sm shadow-2xl"
      :ui="{ body: 'p-6 sm:p-8', footer: 'px-6 py-4 sm:px-8 bg-elevated/50' }"
    >
      <div class="flex flex-col items-center justify-center text-center">
        <div
          class="bg-inverted text-inverted mb-4 flex size-12 items-center justify-center rounded-xl"
        >
          <Icon name="material-symbols:lock-reset" :size="24" />
        </div>

        <h2
          class="text-highlighted font-display text-2xl font-semibold tracking-tight"
        >
          Reset your password
        </h2>

        <p class="text-muted mt-1.5 text-sm">
          Confirm it's you with a code from your authenticator app.
        </p>
      </div>

      <UForm
        :schema="schema"
        :state="state"
        class="mt-8 space-y-5"
        @submit="onSubmit"
      >
        <UFormField label="Username" name="username">
          <UInput v-model="state.username" type="text" size="lg" />
        </UFormField>

        <UFormField label="Authentication code" name="code">
          <AuthOtpInput v-model="state.code" :disabled="loading" />
        </UFormField>

        <UFormField label="New password" name="newPassword">
          <UInput
            v-model="state.newPassword"
            :type="showPassword ? 'text' : 'password'"
            size="lg"
          >
            <template #trailing>
              <Icon
                name="solar:eye-linear"
                size="16"
                class="text-dimmed hover:text-default cursor-pointer transition-colors"
                @pointerdown.prevent="showPassword = true"
                @pointerup="showPassword = false"
                @pointerleave="showPassword = false"
                @pointercancel="showPassword = false"
              />
            </template>
          </UInput>
        </UFormField>

        <UFormField label="Confirm new password" name="confirmPassword">
          <UInput v-model="state.confirmPassword" type="password" size="lg" />
        </UFormField>

        <UButton
          type="submit"
          size="lg"
          class="mt-2 flex w-full justify-center"
          :loading="loading"
        >
          Reset password
        </UButton>
      </UForm>

      <template #footer>
        <p class="text-muted text-center text-xs">
          No authenticator app set up? Your password can't be reset without it.
          You will need to create a new account.
          <NuxtLink
            to="/login"
            class="text-default mt-2 block font-medium underline-offset-4 hover:underline"
          >
            Back to login
          </NuxtLink>
        </p>
      </template>
    </UCard>
  </div>
</template>
