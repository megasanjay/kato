<script setup lang="ts">
const { clear } = useUserSession();
const { enabled: minimal, toggle: toggleMinimal } = useMinimalMode();

const isLogoutConfirmOpen = ref(false);

const handleLogout = async () => {
  await clear();
  isLogoutConfirmOpen.value = false;
};
</script>

<template>
  <div class="-mr-2 flex w-full items-center justify-end gap-1">
    <UTooltip
      :text="
        minimal ? 'Show your tabs' : 'Hide your tabs for fewer distractions'
      "
      placement="top"
    >
      <UButton
        :icon="minimal ? 'i-lucide-panel-bottom-open' : 'i-lucide-focus'"
        :aria-label="minimal ? 'Show tabs' : 'Hide tabs'"
        :aria-pressed="minimal"
        variant="ghost"
        size="lg"
        class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
        @click="toggleMinimal"
      />
    </UTooltip>

    <UTooltip text="Toggle light or dark mode" placement="top">
      <ColorModeToggle
        size="lg"
        class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
      />
    </UTooltip>

    <UTooltip text="How to use Kato" placement="top">
      <UButton
        to="/about"
        variant="ghost"
        size="lg"
        icon="material-symbols:help-outline-rounded"
        class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
      />
    </UTooltip>

    <UTooltip text="Adjust Kato settings" placement="top">
      <UButton
        to="/settings/wallpaper"
        variant="ghost"
        size="lg"
        icon="mingcute:settings-3-fill"
        class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
      />
    </UTooltip>

    <AuthState>
      <template #default="{ loggedIn, user }">
        <div class="flex items-center gap-1">
          <UTooltip
            v-if="loggedIn && user.admin"
            text="View wallpaper admin dashboard"
            placement="top"
          >
            <UButton
              to="/admin/wallpaper"
              variant="ghost"
              size="lg"
              icon="hugeicons:microsoft-admin"
              class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
            />
          </UTooltip>

          <UTooltip v-if="loggedIn" text="View your profile" placement="top">
            <UButton
              to="/profile"
              variant="ghost"
              size="lg"
              icon="material-symbols:account-circle"
              class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
            />
          </UTooltip>

          <UTooltip v-if="loggedIn" text="Log out of your Kato account">
            <UPopover v-model:open="isLogoutConfirmOpen" mode="click">
              <UButton
                size="lg"
                icon="line-md:log-out"
                variant="ghost"
                class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
              />

              <template #content>
                <div class="w-60 p-4">
                  <p class="text-highlighted text-sm font-medium">
                    Log out of your Kato account?
                  </p>

                  <div class="mt-3 flex justify-end gap-2">
                    <UButton
                      label="Cancel"
                      color="neutral"
                      variant="soft"
                      size="xs"
                      @click="isLogoutConfirmOpen = false"
                    />

                    <UButton
                      label="Log out"
                      color="error"
                      variant="solid"
                      size="xs"
                      @click="handleLogout"
                    />
                  </div>
                </div>
              </template>
            </UPopover>
          </UTooltip>

          <UTooltip
            v-else
            text="Log in to sync your data across devices and access it on the web"
          >
            <UButton
              size="lg"
              icon="line-md:log-in"
              to="/login"
              variant="ghost"
              class="text-fg/75 hover:bg-fg/10 hover:text-fg transition-colors"
            />
          </UTooltip>
        </div>
      </template>

      <template #placeholder>
        <!-- this will be rendered on server side -->
        <UIcon name="svg-spinners:pulse-rings-3" class="text-fg/60 size-5" />
      </template>
    </AuthState>
  </div>
</template>
