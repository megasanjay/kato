<script setup lang="ts">
// Login page with client-side validation and redirect-aware sign-in flow.
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

const { loggedIn } = useUserSession();
const route = useRoute();

const routeQueryParams = route.query;

if (loggedIn.value) {
  await navigateTo("/");
}

useSeoMeta({
  title: "Login",
  description:
    "Log in to Kato to see your todos, habits, notes, countdowns and RSS feeds on your new tab page.",
});

const toast = useToast();
const loading = ref(false);

const showPassword = ref(false);

const schema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z
    .string()
    .min(8, "Must be at least 8 characters")
    .max(256, "Must be at most 256 characters"),
});

type Schema = z.output<typeof schema>;

const state = reactive({
  username: import.meta.dev ? "brave_otter_4821" : "",
  password: import.meta.dev ? "tR7kQ2mVx9Lp4Wz" : "",
});

function finishLogin() {
  toast.add({
    title: "Login successful",
    description: "You can now access your account",
    icon: "material-symbols:check-circle-outline",
  });

  window.location.href = safeRedirectPath(routeQueryParams.redirect);
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  loading.value = true;

  await $fetch("/api/auth/login", {
    body: { username: event.data.username, password: event.data.password },
    method: "POST",
  })
    .then(() => {
      finishLogin();
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Error logging in",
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
      <div class="w-full">
        <div class="flex flex-col items-center justify-center text-center">
          <div
            class="bg-inverted text-inverted mb-4 flex size-12 items-center justify-center rounded-xl"
          >
            <Icon name="line-md:log-in" :size="24" />
          </div>

          <h2
            class="text-highlighted font-display text-2xl font-semibold tracking-tight"
          >
            Welcome back
          </h2>

          <p class="text-muted mt-1.5 text-sm">
            Don't have an account?
            <NuxtLink
              to="/signup"
              class="text-highlighted font-medium underline-offset-4 hover:underline"
            >
              Sign up
            </NuxtLink>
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

          <UFormField label="Password" name="password">
            <template #hint>
              <NuxtLink
                to="/forgot-password"
                class="text-muted hover:text-highlighted text-xs underline-offset-4 hover:underline"
              >
                Forgot password?
              </NuxtLink>
            </template>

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
            <template #trailing>
              <Icon name="i-heroicons-arrow-right-20-solid" size="20" />
            </template>
            Continue
          </UButton>
        </UForm>
      </div>

      <template #footer>
        <p class="text-muted text-center text-xs">
          By signing in, you agree to our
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
