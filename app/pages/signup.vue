<script setup lang="ts">
// Signup page that creates a user account.
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

const { loggedIn } = useUserSession();

if (loggedIn.value) {
  await navigateTo("/");
}

useSeoMeta({
  title: "Signup",
  description:
    "Create a free Kato account to save your todos, habits, notes, countdowns and RSS feeds across devices. No email needed.",
});

const toast = useToast();
const loading = ref(false);

const showPassword = ref(false);

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Must be at least 3 characters")
    .max(32, "Must be at most 32 characters")
    .regex(/^[A-Za-z0-9_.-]+$/, "Only letters, numbers, _ . - allowed")
    .refine(
      (name) => !isReservedUsername(name),
      "That username isn't available",
    ),
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(100, "Must be at most 100 characters"),
  lastName: z
    .string()
    .trim()
    .max(100, "Must be at most 100 characters")
    .optional(),
  password: z
    .string()
    .min(8, "Must be at least 8 characters")
    .max(256, "Must be at most 256 characters"),
});

type Schema = z.output<typeof schema>;

const state = reactive({
  username: import.meta.dev ? "brave_otter_4821" : "",
  lastName: import.meta.dev ? "Whitfield" : "",
  firstName: import.meta.dev ? "Marisol" : "",
  password: import.meta.dev ? "tR7kQ2mVx9Lp4Wz" : "",
});

async function onSubmit(event: FormSubmitEvent<Schema>) {
  const body = {
    username: event.data.username,
    lastName: event.data.lastName,
    firstName: event.data.firstName,
    password: event.data.password,
  };

  loading.value = true;

  await $fetch("/api/auth/signup", {
    body,
    method: "POST",
  })
    .then(() => {
      toast.add({
        title: "Account created successfully",
        color: "info",
        description:
          "You can now log in. Set up two-factor authentication from your profile to be able to reset your password.",
        icon: "material-symbols:check-circle-outline",
      });
      window.location.href = "/login";
    })
    .catch((error) => {
      console.error(error.data);
      toast.add({
        title: "Error creating account",
        color: "error",
        description: error.data.statusMessage,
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
      <div class="w-full">
        <div class="flex flex-col items-center justify-center text-center">
          <div
            class="bg-inverted text-inverted mb-4 flex size-12 items-center justify-center rounded-xl"
          >
            <Icon name="line-md:account-add" :size="24" />
          </div>

          <h2
            class="text-highlighted font-display text-2xl font-semibold tracking-tight"
          >
            Create an account
          </h2>

          <p class="text-muted mt-1.5 text-sm">
            Already have an account?
            <NuxtLink
              to="/login"
              class="text-highlighted font-medium underline-offset-4 hover:underline"
            >
              Login
            </NuxtLink>
          </p>
        </div>

        <UForm
          :schema="schema"
          :state="state"
          class="mt-8 space-y-5"
          @submit="onSubmit"
        >
          <UFormField label="Username" name="username" required>
            <UInput v-model="state.username" type="text" size="lg" />
          </UFormField>

          <div class="grid grid-cols-2 gap-3">
            <UFormField label="First Name" name="firstName" required>
              <UInput v-model="state.firstName" type="text" size="lg" />
            </UFormField>

            <UFormField label="Last Name" name="lastName">
              <UInput v-model="state.lastName" type="text" size="lg" />
            </UFormField>
          </div>

          <UFormField label="Password" name="password" required>
            <UInput
              v-model="state.password"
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

          <UButton
            type="submit"
            size="lg"
            class="mt-2 flex w-full justify-center"
            :loading="loading"
          >
            Create account
          </UButton>
        </UForm>
      </div>

      <template #footer>
        <p class="text-muted text-center text-xs">
          By signing up, you agree to our
          <NuxtLink
            to="/terms"
            class="text-default font-medium underline-offset-4 hover:underline"
            >Terms of Service</NuxtLink
          >
          and acknowledge our
          <NuxtLink
            to="/privacy"
            class="text-default font-medium underline-offset-4 hover:underline"
            >Privacy Policy</NuxtLink
          >.
        </p>
      </template>
    </UCard>
  </div>
</template>
