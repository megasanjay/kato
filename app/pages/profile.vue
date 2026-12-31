<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

definePageMeta({
  middleware: ["auth"],
});

useSeoMeta({
  title: "Profile",
});

const toast = useToast();
const { fetch: refreshSession } = useUserSession();

const { data: userData, refresh: refreshUser } = await useFetch("/api/user");

function showError(
  title: string,
  error: { data?: { statusMessage?: string } },
) {
  toast.add({
    title,
    color: "error",
    description: error.data?.statusMessage,
    icon: "material-symbols:error",
  });
}

const initials = computed(() => {
  const first = userData.value?.firstName?.charAt(0) ?? "";
  const last = userData.value?.lastName?.charAt(0) ?? "";

  return (first + last).toUpperCase() || "?";
});

const avatarFailed = ref(false);

// Seeded with the user's id (not their username) so the avatar stays stable
// without sending anything personal to DiceBear.
const avatarUrl = computed(() =>
  userData.value?.id
    ? `https://api.dicebear.com/11.x/moods/svg?seed=${encodeURIComponent(userData.value.id)}&animation=true`
    : undefined,
);

// ---- Name ----

const nameSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().max(100),
});

type NameSchema = z.output<typeof nameSchema>;

const nameState = reactive({
  firstName: userData.value?.firstName ?? "",
  lastName: userData.value?.lastName ?? "",
});

const savingName = ref(false);

const nameChanged = computed(
  () =>
    nameState.firstName.trim() !== (userData.value?.firstName ?? "") ||
    nameState.lastName.trim() !== (userData.value?.lastName ?? ""),
);

async function saveName(event: FormSubmitEvent<NameSchema>) {
  savingName.value = true;

  await $fetch("/api/user", { method: "PATCH", body: event.data })
    .then(async () => {
      await Promise.all([refreshUser(), refreshSession()]);

      toast.add({
        title: "Profile updated",
        icon: "material-symbols:check-circle-outline",
      });
    })
    .catch((error) => showError("Couldn't update profile", error))
    .finally(() => {
      savingName.value = false;
    });
}

// ---- 2FA setup ----

const setupOpen = ref(false);
const setupLoading = ref(false);
const setupData = ref<{
  qrCode: string;
  secret: string;
  otpAuthUri: string;
} | null>(null);
const setupPassword = ref("");
const setupCode = ref("");

function openSetup() {
  setupPassword.value = "";
  setupCode.value = "";
  setupData.value = null;
  setupOpen.value = true;
}

async function startSetup() {
  if (!setupPassword.value) {
    return;
  }

  setupLoading.value = true;

  await $fetch("/api/user/otp/setup", {
    method: "POST",
    body: { password: setupPassword.value },
  })
    .then((data) => {
      setupPassword.value = "";
      setupData.value = data;
    })
    .catch((error) => showError("Couldn't start setup", error))
    .finally(() => {
      setupLoading.value = false;
    });
}

async function confirmSetup() {
  if (setupCode.value.length !== 6) {
    return;
  }

  setupLoading.value = true;

  await $fetch("/api/user/otp/verify", {
    method: "POST",
    body: { code: setupCode.value },
  })
    .then(async () => {
      setupOpen.value = false;
      await refreshUser();

      toast.add({
        title: "Two-factor authentication enabled",
        description:
          "You'll be asked for a code when you change or reset your password.",
        icon: "material-symbols:check-circle-outline",
      });
    })
    .catch((error) => {
      setupCode.value = "";
      showError("Code not accepted", error);
    })
    .finally(() => {
      setupLoading.value = false;
    });
}

const secretCopied = ref(false);

async function copySecret() {
  if (!setupData.value) {
    return;
  }

  await navigator.clipboard.writeText(setupData.value.secret);
  secretCopied.value = true;
  setTimeout(() => (secretCopied.value = false), 2000);
}

// ---- 2FA disable ----

const disableOpen = ref(false);
const disableLoading = ref(false);
const disableState = reactive({ password: "", code: "" });

function openDisable() {
  disableState.password = "";
  disableState.code = "";
  disableOpen.value = true;
}

async function confirmDisable() {
  disableLoading.value = true;

  await $fetch("/api/user/otp/disable", {
    method: "POST",
    body: { ...disableState },
  })
    .then(async () => {
      disableOpen.value = false;
      await refreshUser();

      toast.add({
        title: "Two-factor authentication disabled",
        description: "Your other devices have been signed out.",
        icon: "material-symbols:check-circle-outline",
      });
    })
    .catch((error) => {
      disableState.code = "";
      showError("Couldn't disable two-factor auth", error);
    })
    .finally(() => {
      disableLoading.value = false;
    });
}

// ---- Change password ----

const passwordOpen = ref(false);
const passwordLoading = ref(false);

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(256),
    newPassword: z
      .string()
      .min(8, "Must be at least 8 characters")
      .max(256, "Must be at most 256 characters"),
    confirmPassword: z.string(),
    code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

const passwordState = reactive({
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
  code: "",
});

function openChangePassword() {
  passwordState.currentPassword = "";
  passwordState.newPassword = "";
  passwordState.confirmPassword = "";
  passwordState.code = "";
  passwordOpen.value = true;
}

async function changePassword() {
  passwordLoading.value = true;

  await $fetch("/api/user/password", {
    method: "POST",
    body: {
      currentPassword: passwordState.currentPassword,
      newPassword: passwordState.newPassword,
      code: passwordState.code,
    },
  })
    .then(() => {
      passwordOpen.value = false;

      toast.add({
        title: "Password changed",
        description: "Your other devices have been signed out.",
        icon: "material-symbols:check-circle-outline",
      });
    })
    .catch((error) => {
      passwordState.code = "";
      showError("Couldn't change password", error);
    })
    .finally(() => {
      passwordLoading.value = false;
    });
}

// ---- Clear device data ----

const clearDeviceOpen = ref(false);
const clearDeviceLoading = ref(false);
const clearDeviceData = useClearDeviceData();

async function confirmClearDevice() {
  clearDeviceLoading.value = true;

  // Ends with a full page load to the home page.
  await clearDeviceData();
}

// ---- Delete account ----

const deleteOpen = ref(false);
const deleteLoading = ref(false);
const deleteState = reactive({ password: "", code: "" });

const canDelete = computed(
  () =>
    !!deleteState.password &&
    (!userData.value?.totpEnabled || deleteState.code.length === 6),
);

function openDelete() {
  deleteState.password = "";
  deleteState.code = "";
  deleteOpen.value = true;
}

async function confirmDelete() {
  if (!canDelete.value) {
    return;
  }

  deleteLoading.value = true;

  await $fetch("/api/user", {
    method: "DELETE",
    body: {
      password: deleteState.password,
      code: userData.value?.totpEnabled ? deleteState.code : undefined,
    },
  })
    .then(async () => {
      deleteOpen.value = false;
      // The server already cleared the session cookie; sync the client state.
      await refreshSession();

      toast.add({
        title: "Account deleted",
        description: "Your account and everything in it have been removed.",
        icon: "material-symbols:check-circle-outline",
      });

      await navigateTo("/");
    })
    .catch((error) => {
      deleteState.code = "";
      showError("Couldn't delete account", error);
    })
    .finally(() => {
      deleteLoading.value = false;
    });
}
</script>

<template>
  <div
    class="bg-muted/90 h-full overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
  >
    <PageHomeBar />

    <UContainer class="max-w-3xl pt-2 pb-10 sm:pt-4 sm:pb-14">
      <div class="space-y-6">
        <!-- Header -->
        <div
          class="bg-default ring-default flex items-center gap-4 overflow-hidden rounded-2xl p-5 shadow-sm ring sm:items-stretch sm:gap-0 sm:p-0"
        >
          <!-- From sm up the avatar fills the card's full height, flush with its
               left edge. On phones that square would crowd out the name, so it's
               a small tile inside the padding instead. -->
          <div
            class="bg-elevated flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:aspect-square sm:size-auto sm:self-stretch sm:rounded-none"
          >
            <img
              v-if="avatarUrl && !avatarFailed"
              :src="avatarUrl"
              alt="Your avatar"
              class="size-full object-cover"
              @error="avatarFailed = true"
            />

            <span v-else class="text-highlighted text-3xl font-semibold">
              {{ initials }}
            </span>
          </div>

          <div class="flex min-w-0 flex-col justify-center sm:p-8">
            <h1
              class="text-highlighted font-display truncate text-2xl font-semibold tracking-tight"
            >
              {{ userData?.firstName }} {{ userData?.lastName }}
            </h1>

            <p class="text-muted truncate">@{{ userData?.username }}</p>

            <p v-if="userData?.createdAt" class="text-dimmed mt-1 text-xs">
              Member since
              {{ new Date(userData.createdAt).toLocaleDateString() }}
            </p>
          </div>
        </div>

        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <h2 class="text-highlighted text-lg font-semibold">Your name</h2>

          <p class="text-muted mt-1 text-sm">
            How you appear in Kato. Your username can't be changed.
          </p>

          <UForm
            :schema="nameSchema"
            :state="nameState"
            class="mt-6 space-y-5"
            @submit="saveName"
          >
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <UFormField label="First name" name="firstName" required>
                <UInput v-model="nameState.firstName" class="w-full" />
              </UFormField>

              <UFormField label="Last name" name="lastName">
                <UInput v-model="nameState.lastName" class="w-full" />
              </UFormField>
            </div>

            <div class="flex justify-end">
              <UButton
                type="submit"
                label="Save"
                :loading="savingName"
                :disabled="!nameChanged"
              />
            </div>
          </UForm>
        </div>

        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <h2 class="text-highlighted text-lg font-semibold">Security</h2>

          <div class="divide-default mt-4 divide-y">
            <!-- Two-factor -->
            <div
              class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div class="flex items-center gap-2">
                  <p class="text-highlighted font-medium">
                    Two-factor authentication
                  </p>

                  <UBadge
                    :color="userData?.totpEnabled ? 'success' : 'neutral'"
                    variant="subtle"
                    :label="userData?.totpEnabled ? 'On' : 'Off'"
                  />
                </div>

                <p class="text-muted mt-1 text-sm">
                  Use codes from an authenticator app to confirm password
                  changes. It's the only way to reset a forgotten password.
                </p>
              </div>

              <UButton
                v-if="userData?.totpEnabled"
                label="Turn off"
                color="error"
                variant="soft"
                class="shrink-0"
                @click="openDisable"
              />

              <UButton
                v-else
                label="Set up"
                icon="material-symbols:qr-code-scanner"
                class="shrink-0"
                @click="openSetup"
              />
            </div>

            <div
              class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p class="text-highlighted font-medium">Password</p>

                <p class="text-muted mt-1 text-sm">
                  <template v-if="userData?.totpEnabled">
                    Requires your current password and an authentication code.
                  </template>

                  <template v-else>
                    Set up two-factor authentication to change your password.
                  </template>
                </p>
              </div>

              <UButton
                label="Change password"
                icon="i-heroicons-key"
                color="neutral"
                variant="outline"
                class="shrink-0"
                :disabled="!userData?.totpEnabled"
                @click="openChangePassword"
              />
            </div>
          </div>
        </div>

        <!-- This device -->
        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <div
            class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 class="text-highlighted text-lg font-semibold">
                Clear data on this device
              </h2>

              <p class="text-muted mt-1 text-sm">
                Sign out and remove everything Kato has saved in this browser.
                Your account and its content aren't affected.
              </p>
            </div>

            <UButton
              label="Clear device data"
              icon="material-symbols:cleaning-services-outline"
              color="neutral"
              variant="outline"
              class="shrink-0"
              @click="clearDeviceOpen = true"
            />
          </div>
        </div>

        <!-- Delete account -->
        <div
          class="bg-default ring-error/30 rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <div
            class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 class="text-highlighted text-lg font-semibold">
                Delete account
              </h2>

              <p class="text-muted mt-1 text-sm">
                Permanently delete your account and everything in it. This can't
                be undone.
              </p>
            </div>

            <UButton
              label="Delete account"
              icon="material-symbols:delete-outline"
              color="error"
              variant="soft"
              class="shrink-0"
              @click="openDelete"
            />
          </div>
        </div>
      </div>
    </UContainer>

    <UModal
      v-model:open="setupOpen"
      title="Set up two-factor authentication"
      :description="
        setupData
          ? 'Scan the QR code with an authenticator app, then enter the code it shows.'
          : 'Enter your current password to continue.'
      "
    >
      <template #body>
        <form v-if="!setupData" class="space-y-5" @submit.prevent="startSetup">
          <UFormField label="Password" name="password">
            <UInput
              v-model="setupPassword"
              type="password"
              autocomplete="current-password"
              class="w-full"
            />
          </UFormField>

          <UButton
            type="submit"
            label="Continue"
            class="flex w-full justify-center"
            :loading="setupLoading"
            :disabled="!setupPassword"
          />
        </form>

        <div v-else class="space-y-6">
          <div class="flex flex-col items-center gap-4">
            <!-- White backing keeps the QR code scannable in dark mode. -->
            <div class="rounded-xl bg-white p-3">
              <img
                :src="setupData.qrCode"
                alt="QR code for your authenticator app"
                class="size-48"
              />
            </div>

            <!-- On a phone the QR code is on the same screen as the
                 authenticator, so offer to open the app directly. -->
            <UButton
              :to="setupData.otpAuthUri"
              external
              label="Open in authenticator app"
              icon="material-symbols:open-in-new"
              color="neutral"
              variant="outline"
              class="pointer-fine:hidden"
            />

            <div class="w-full text-center">
              <p class="text-muted text-xs">Can't scan? Enter this key:</p>

              <button
                type="button"
                class="text-highlighted hover:bg-elevated mt-1 inline-flex max-w-full items-center gap-2 rounded-md px-2 py-1 font-mono text-sm break-all"
                @click="copySecret"
              >
                {{ setupData.secret }}
                <UIcon
                  :name="
                    secretCopied
                      ? 'material-symbols:check'
                      : 'material-symbols:content-copy-outline'
                  "
                  class="size-4 shrink-0"
                />
              </button>
            </div>
          </div>

          <form class="space-y-4" @submit.prevent="confirmSetup">
            <div class="flex flex-col items-center gap-2">
              <p class="text-highlighted text-sm font-medium">
                Enter the 6-digit code from your app
              </p>

              <AuthOtpInput
                v-model="setupCode"
                :disabled="setupLoading"
                @complete="confirmSetup"
              />
            </div>

            <UButton
              type="submit"
              label="Verify and turn on"
              class="flex w-full justify-center"
              :loading="setupLoading"
              :disabled="setupCode.length !== 6"
            />
          </form>
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="disableOpen"
      title="Turn off two-factor authentication"
      description="Without it you won't be able to reset a forgotten password."
    >
      <template #body>
        <form class="space-y-5" @submit.prevent="confirmDisable">
          <UFormField label="Password" name="password">
            <UInput
              v-model="disableState.password"
              type="password"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Authentication code" name="code">
            <AuthOtpInput
              v-model="disableState.code"
              :disabled="disableLoading"
            />
          </UFormField>

          <UButton
            type="submit"
            label="Turn off"
            color="error"
            class="flex w-full justify-center"
            :loading="disableLoading"
            :disabled="!disableState.password || disableState.code.length !== 6"
          />
        </form>
      </template>
    </UModal>

    <UModal v-model:open="passwordOpen" title="Change password">
      <template #body>
        <UForm
          :schema="passwordSchema"
          :state="passwordState"
          class="space-y-5"
          @submit="changePassword"
        >
          <UFormField label="Current password" name="currentPassword">
            <UInput
              v-model="passwordState.currentPassword"
              type="password"
              class="w-full"
            />
          </UFormField>

          <UFormField label="New password" name="newPassword">
            <UInput
              v-model="passwordState.newPassword"
              type="password"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Confirm new password" name="confirmPassword">
            <UInput
              v-model="passwordState.confirmPassword"
              type="password"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Authentication code" name="code">
            <AuthOtpInput
              v-model="passwordState.code"
              :disabled="passwordLoading"
            />
          </UFormField>

          <UButton
            type="submit"
            label="Change password"
            class="flex w-full justify-center"
            :loading="passwordLoading"
          />
        </UForm>
      </template>
    </UModal>

    <UModal
      v-model:open="clearDeviceOpen"
      title="Clear data on this device?"
      description="Kato will forget everything it saved in this browser."
    >
      <template #body>
        <ul class="text-default list-disc space-y-1.5 pl-5 text-sm">
          <li>You'll be signed out here. Other devices stay signed in.</li>
          <li>
            Kato's cookies are removed, including a running Pomodoro timer.
          </li>
          <li>
            Saved display settings reset, such as a light or dark mode override
            and the tab you last had open on your phone.
          </li>
        </ul>

        <p class="text-muted mt-4 text-sm">
          Your todos, habits, notes, countdowns, feeds and settings are saved to
          your account, so they'll be there when you sign in again. To remove
          those, delete your account instead.
        </p>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="soft"
            :disabled="clearDeviceLoading"
            @click="clearDeviceOpen = false"
          />

          <UButton
            label="Clear and sign out"
            color="neutral"
            variant="solid"
            :loading="clearDeviceLoading"
            @click="confirmClearDevice"
          />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="deleteOpen"
      title="Delete your account?"
      description="Your todos, notes, habits, countdowns, RSS subscriptions and settings will be permanently deleted. This can't be undone."
    >
      <template #body>
        <form class="space-y-5" @submit.prevent="confirmDelete">
          <UFormField label="Password" name="password">
            <UInput
              v-model="deleteState.password"
              type="password"
              autocomplete="current-password"
              class="w-full"
            />
          </UFormField>

          <UFormField
            v-if="userData?.totpEnabled"
            label="Authentication code"
            name="code"
          >
            <AuthOtpInput
              v-model="deleteState.code"
              :disabled="deleteLoading"
            />
          </UFormField>

          <UButton
            type="submit"
            label="Delete my account"
            color="error"
            class="flex w-full justify-center"
            :loading="deleteLoading"
            :disabled="!canDelete"
          />
        </form>
      </template>
    </UModal>
  </div>
</template>
