<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
  layout: "admin",
});

useSeoMeta({
  title: "Wallpapers | Admin",
});

type AdminWallpaper = {
  id: string;
  date: string;
  url: string;
  description: string;
  authorName: string;
  username: string;
  unsplashUrl: string;
  portfolioUrl: string;
  city: string;
  country: string;
  colorMode: "light" | "dark";
  createdAt: string;
};

const dayjs = useDayjs();
const toast = useToast();
const { user } = useUserSession();

watchEffect(() => {
  if (import.meta.client && user.value && !user.value.admin) {
    navigateTo("/");
  }
});

const {
  data: wallpapers,
  error,
  status,
} = await useFetch<AdminWallpaper[]>("/api/admin/wallpaper", {
  method: "GET",
});

if (error.value) {
  toast.add({
    title: "Unable to load wallpapers",
    description:
      error.value.data?.message ||
      "An error occurred while fetching wallpapers.",
    icon: "material-symbols:error",
    color: "error",
  });
}

const deletingId = ref<string | null>(null);
const updatingId = ref<string | null>(null);
const regeneratingId = ref<string | null>(null);
const ultrawide = ref(false);

const toggleUltrawide = () => {
  ultrawide.value = !ultrawide.value;
};

const today = computed(() => dayjs().format("YYYY-MM-DD"));

const formattedDate = (date: string) =>
  dayjs(date).format("dddd, MMMM D, YYYY");

const isUpcoming = (date: string) => dayjs(date).isAfter(today.value, "day");

const isToday = (date: string) => date === today.value;

const previewTextClass = (wallpaper: AdminWallpaper) =>
  wallpaper.colorMode === "light" ? "text-zinc-950" : "text-white";

const setColorMode = async (
  wallpaper: AdminWallpaper,
  colorMode: AdminWallpaper["colorMode"],
) => {
  if (updatingId.value) {
    return;
  }

  const previousValue = wallpaper.colorMode;
  wallpaper.colorMode = colorMode;
  updatingId.value = wallpaper.id;

  try {
    await $fetch(`/api/admin/wallpaper/${wallpaper.id}`, {
      method: "PATCH",
      body: { colorMode },
    });

    toast.add({
      title: `Switched to ${colorMode} mode`,
      description: `${formattedDate(wallpaper.date)} will use ${colorMode} mode.`,
      color: "success",
      icon: "material-symbols:check-circle",
    });
  } catch (patchError: unknown) {
    const message =
      patchError && typeof patchError === "object" && "data" in patchError
        ? (patchError as { data?: { message?: string } }).data?.message
        : undefined;

    wallpaper.colorMode = previousValue;

    toast.add({
      title: "Failed to update color mode",
      description: message || "Could not update the color mode.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    updatingId.value = null;
  }
};

const deleteWallpaper = async (wallpaper: AdminWallpaper) => {
  if (deletingId.value) {
    return;
  }

  deletingId.value = wallpaper.id;

  try {
    await $fetch(`/api/admin/wallpaper/${wallpaper.id}`, {
      method: "DELETE",
    });

    if (wallpapers.value) {
      wallpapers.value = wallpapers.value.filter(
        (item) => item.id !== wallpaper.id,
      );
    }

    toast.add({
      title: "Wallpaper deleted",
      description: `${formattedDate(wallpaper.date)} removed from schedule.`,
      color: "success",
      icon: "material-symbols:delete-outline",
    });
  } catch (deleteError: unknown) {
    const message =
      deleteError && typeof deleteError === "object" && "data" in deleteError
        ? (deleteError as { data?: { message?: string } }).data?.message
        : undefined;

    toast.add({
      title: "Delete failed",
      description: message || "Could not delete this wallpaper.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    deletingId.value = null;
  }
};

const regenerateWallpaper = async (wallpaper: AdminWallpaper) => {
  if (regeneratingId.value) {
    return;
  }

  regeneratingId.value = wallpaper.id;

  try {
    const updated = await $fetch<AdminWallpaper>(
      `/api/admin/wallpaper/${wallpaper.id}/regenerate`,
      {
        method: "POST",
      },
    );

    if (wallpapers.value) {
      for (let i = 0; i < wallpapers.value.length; i += 1) {
        if (wallpapers.value[i]?.id === wallpaper.id) {
          wallpapers.value[i] = updated;
          break;
        }
      }
    }

    toast.add({
      title: "Wallpaper regenerated",
      description: `${formattedDate(wallpaper.date)} has a new image now.`,
      color: "success",
      icon: "material-symbols:refresh",
    });
  } catch (regenerateError: unknown) {
    const message =
      regenerateError &&
      typeof regenerateError === "object" &&
      "data" in regenerateError
        ? (regenerateError as { data?: { message?: string } }).data?.message
        : undefined;

    toast.add({
      title: "Regeneration failed",
      description: message || "Could not replace this wallpaper.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    regeneratingId.value = null;
  }
};
</script>

<template>
  <div class="mx-auto w-full space-y-6" :class="ultrawide ? '' : 'max-w-7xl'">
    <UPageHeader
      title="Wallpapers"
      description="Preview, regenerate, and tune the daily wallpapers."
    >
      <template #links>
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          :icon="
            ultrawide
              ? 'material-symbols:fullscreen-exit'
              : 'material-symbols:fullscreen'
          "
          @click="toggleUltrawide"
        >
          {{ ultrawide ? "Normal Width" : "Ultrawide" }}
        </UButton>
      </template>
    </UPageHeader>

    <div>
      <div
        v-if="status === 'pending' && !wallpapers?.length"
        class="bg-default/85 text-muted ring-default rounded-2xl p-10 text-center text-sm shadow-sm ring backdrop-blur-xl"
      >
        Loading wallpapers...
      </div>

      <div
        v-else-if="!wallpapers?.length"
        class="bg-default/85 text-muted ring-default rounded-2xl p-10 text-center text-sm shadow-sm ring backdrop-blur-xl"
      >
        No wallpapers found.
      </div>

      <div
        v-else
        class="grid grid-cols-1 gap-6 md:grid-cols-2"
        :class="ultrawide ? 'xl:grid-cols-4' : 'xl:grid-cols-3'"
      >
        <div
          v-for="wallpaper in wallpapers"
          :key="wallpaper.id"
          class="bg-default/90 ring-default flex flex-col overflow-hidden rounded-2xl shadow-sm ring backdrop-blur-xl"
        >
          <div class="relative aspect-[16/10] w-full overflow-hidden">
            <img
              :src="wallpaper.url"
              :alt="`Wallpaper for ${formattedDate(wallpaper.date)}`"
              class="absolute inset-0 h-full w-full object-cover"
            />

            <div
              class="pointer-events-none absolute inset-0"
              :class="
                wallpaper.colorMode === 'light'
                  ? 'bg-[radial-gradient(circle,transparent_35%,rgba(255,255,255,0.3)_68%,rgba(255,255,255,0.7)_100%)]'
                  : 'bg-[radial-gradient(circle,transparent_35%,rgba(0,0,0,0.45)_68%,rgba(0,0,0,0.8)_100%)]'
              "
            />

            <div
              class="absolute inset-x-0 top-[30%] flex -translate-y-1/2 items-center justify-center px-4"
            >
              <div class="flex w-max flex-col">
                <h2
                  class="text-center text-5xl font-semibold tracking-tight"
                  :class="previewTextClass(wallpaper)"
                >
                  12:23
                </h2>

                <p
                  class="w-full text-center text-lg"
                  :class="previewTextClass(wallpaper)"
                >
                  {{ formattedDate(wallpaper.date) }}
                </p>
              </div>
            </div>

            <div class="absolute top-3 left-3 flex gap-2">
              <UBadge
                v-if="isUpcoming(wallpaper.date)"
                color="warning"
                variant="solid"
                label="Upcoming"
              />

              <UBadge
                v-else-if="isToday(wallpaper.date)"
                color="primary"
                variant="solid"
                label="Today"
              />

              <UBadge v-else color="neutral" variant="solid" label="Past" />
            </div>
          </div>

          <div class="flex flex-1 flex-col gap-4 p-5">
            <div class="space-y-1">
              <p class="text-highlighted text-sm font-semibold">
                {{ formattedDate(wallpaper.date) }}
              </p>

              <p class="text-toned line-clamp-2 text-sm">
                {{ wallpaper.description }}
              </p>
            </div>

            <p class="text-muted text-xs">
              by {{ wallpaper.authorName }} ({{ wallpaper.username }}) •
              {{ wallpaper.city }},
              {{ wallpaper.country }}
            </p>

            <div
              class="border-default mt-auto flex flex-col gap-3 border-t pt-4"
            >
              <div class="flex flex-wrap items-center gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="outline"
                  :icon="
                    wallpaper.colorMode === 'light'
                      ? 'i-lucide-moon'
                      : 'i-lucide-sun'
                  "
                  :loading="updatingId === wallpaper.id"
                  @click="
                    setColorMode(
                      wallpaper,
                      wallpaper.colorMode === 'light' ? 'dark' : 'light',
                    )
                  "
                >
                  Use {{ wallpaper.colorMode === "light" ? "Dark" : "Light" }}
                  Mode
                </UButton>

                <UBadge
                  color="neutral"
                  variant="subtle"
                  :icon="
                    wallpaper.colorMode === 'light'
                      ? 'i-lucide-sun'
                      : 'i-lucide-moon'
                  "
                  :label="`${wallpaper.colorMode === 'light' ? 'Light' : 'Dark'} mode`"
                />
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="soft"
                  icon="material-symbols:refresh"
                  :loading="regeneratingId === wallpaper.id"
                  @click="regenerateWallpaper(wallpaper)"
                >
                  Regenerate
                </UButton>

                <UButton
                  :to="wallpaper.unsplashUrl"
                  target="_blank"
                  size="sm"
                  color="neutral"
                  variant="ghost"
                  icon="material-symbols:open-in-new"
                >
                  Source
                </UButton>

                <UPopover mode="click">
                  <UButton
                    size="sm"
                    color="error"
                    variant="soft"
                    icon="material-symbols:delete-outline"
                    :loading="deletingId === wallpaper.id"
                  >
                    Delete
                  </UButton>

                  <template #content>
                    <div class="w-64 p-4">
                      <p class="text-highlighted text-sm font-medium">
                        Delete wallpaper for
                        {{ formattedDate(wallpaper.date) }}?
                      </p>

                      <p class="text-muted mt-1 text-xs">
                        This cannot be undone.
                      </p>

                      <div class="mt-3 flex justify-end gap-2">
                        <UButton
                          label="Cancel"
                          color="neutral"
                          size="xs"
                          variant="soft"
                        />

                        <UButton
                          label="Delete"
                          color="error"
                          size="xs"
                          variant="solid"
                          :loading="deletingId === wallpaper.id"
                          @click="deleteWallpaper(wallpaper)"
                        />
                      </div>
                    </div>
                  </template>
                </UPopover>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
