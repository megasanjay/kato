<script setup>
// Protected profile page that displays the authenticated user's account details.
definePageMeta({
  middleware: ["auth"],
});

useSeoMeta({
  title: "Profile",
});

const { data: userData } = await useFetch("/api/user");
</script>

<template>
  <div class="bg-muted/90 h-full overflow-y-auto backdrop-blur-md">
    <UContainer class="max-w-3xl py-10 sm:py-14">
      <div class="space-y-6">
        <!-- Profile Card -->
        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <div class="flex flex-col items-center space-y-4">
            <UAvatar
              :text="
                userData?.givenName?.charAt(0)?.toUpperCase() ||
                userData?.familyName?.charAt(0)?.toUpperCase() ||
                '?'
              "
              size="3xl"
              class="bg-inverted text-inverted"
            />

            <div class="text-center">
              <h1
                class="text-highlighted text-2xl font-semibold tracking-tight"
              >
                {{ userData?.givenName }} {{ userData?.familyName }}
              </h1>

              <p class="text-muted mt-0.5">
                {{ userData?.emailAddress }}
              </p>

              <div class="mt-2">
                <UBadge
                  :color="userData?.emailVerified ? 'success' : 'error'"
                  variant="subtle"
                  :label="userData?.emailVerified ? 'Verified' : 'Not Verified'"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Account Information -->
        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <h2 class="text-highlighted mb-6 text-lg font-semibold">
            Account Information
          </h2>

          <div class="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
            <div>
              <label
                class="text-muted block text-xs font-medium tracking-wide uppercase"
              >
                First Name
              </label>

              <p class="text-highlighted mt-1">
                {{ userData?.givenName }}
              </p>
            </div>

            <div>
              <label
                class="text-muted block text-xs font-medium tracking-wide uppercase"
              >
                Last Name
              </label>

              <p class="text-highlighted mt-1">
                {{ userData?.familyName }}
              </p>
            </div>

            <div>
              <label
                class="text-muted block text-xs font-medium tracking-wide uppercase"
              >
                Email
              </label>

              <p class="text-highlighted mt-1">
                {{ userData?.emailAddress }}
              </p>
            </div>

            <div>
              <label
                class="text-muted block text-xs font-medium tracking-wide uppercase"
              >
                Account Created
              </label>

              <p class="text-highlighted mt-1">
                {{ new Date(userData?.created).toLocaleDateString() }}
              </p>
            </div>

            <div>
              <label
                class="text-muted block text-xs font-medium tracking-wide uppercase"
              >
                Last Updated
              </label>

              <p class="text-highlighted mt-1">
                {{ new Date(userData?.updated).toLocaleDateString() }}
              </p>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div
          class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-8"
        >
          <h2 class="text-highlighted mb-4 text-lg font-semibold">
            Account Actions
          </h2>

          <div class="flex flex-wrap gap-3">
            <UButton
              color="neutral"
              variant="solid"
              label="Change Password"
              icon="i-heroicons-key"
            />

            <UButton
              color="error"
              variant="soft"
              label="Delete Account"
              icon="i-heroicons-trash"
            />
          </div>
        </div>
      </div>
    </UContainer>
  </div>
</template>
