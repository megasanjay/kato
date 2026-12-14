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
  orientation: "landscape" | "portrait";
  url: string;
  description: string;
  authorName: string;
  username: string;
  unsplashUrl: string;
  portfolioUrl: string;
  city: string;
  country: string;
  colorMode: "light" | "dark";
  parallax: boolean;
  focalY: number;
  createdAt: string;
};

type WallpaperFilter = "all" | "upcoming" | "past";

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
const confirmDeleteId = ref<string | null>(null);
const previewId = ref<string | null>(null);
const cropId = ref<string | null>(null);
// Shared with the admin layout, which owns the page width.
const ultrawide = useState("admin-ultrawide", () => false);
const filter = ref<WallpaperFilter>("all");

const toggleUltrawide = () => {
  ultrawide.value = !ultrawide.value;
};

// Live clock so the previews match what the new tab page actually shows.
const now = ref(dayjs());
let clockInterval: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  clockInterval = setInterval(() => {
    now.value = dayjs();
  }, 1000 * 15);
});

onBeforeUnmount(() => {
  if (clockInterval) {
    clearInterval(clockInterval);
  }
});

const clockTime = computed(() => now.value.format("h:mm"));
const today = computed(() => now.value.format("YYYY-MM-DD"));

const formattedDate = (date: string) =>
  dayjs(date).format("dddd, MMMM D, YYYY");

const shortDate = (date: string) => dayjs(date).format("ddd, MMM D");

const relativeDay = (date: string) => {
  const diff = dayjs(date).startOf("day").diff(dayjs(today.value), "day");

  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 0) return `In ${diff} days`;

  return `${Math.abs(diff)} days ago`;
};

const isUpcoming = (date: string) => dayjs(date).isAfter(today.value, "day");

const isToday = (date: string) => date === today.value;

const placeLabel = (wallpaper: AdminWallpaper) =>
  [wallpaper.city, wallpaper.country]
    .filter((part) => part && part !== "Unknown")
    .join(", ");

// Unsplash raw URLs accept sizing params; keep grid thumbnails light.
const sizedUrl = (url: string, width: number) => {
  if (!url.includes("images.unsplash.com")) {
    return url;
  }

  return `${url}&w=${width}&q=75&fit=crop`;
};

const textClass = (wallpaper: AdminWallpaper) =>
  wallpaper.colorMode === "light" ? "text-zinc-950" : "text-white";

const shadowClass = (wallpaper: AdminWallpaper) =>
  wallpaper.colorMode === "light"
    ? "[text-shadow:0_1px_12px_rgba(255,255,255,0.45)]"
    : "[text-shadow:0_2px_16px_rgba(0,0,0,0.45)]";

const vignetteClass = (wallpaper: AdminWallpaper) =>
  wallpaper.colorMode === "light"
    ? "bg-[radial-gradient(circle,transparent_35%,rgba(255,255,255,0.3)_68%,rgba(255,255,255,0.7)_100%)]"
    : "bg-[radial-gradient(circle,transparent_35%,rgba(0,0,0,0.45)_68%,rgba(0,0,0,0.8)_100%)]";

const todayWallpaper = computed(() => {
  const today = (wallpapers.value ?? []).filter((wallpaper) =>
    isToday(wallpaper.date),
  );

  return (
    today.find((wallpaper) => wallpaper.orientation === "landscape") ?? today[0]
  );
});

const stats = computed(() => {
  const list = wallpapers.value ?? [];
  const upcoming = list.filter((wallpaper) => isUpcoming(wallpaper.date));
  const past = list.filter(
    (wallpaper) => !isUpcoming(wallpaper.date) && !isToday(wallpaper.date),
  );
  const light = list.filter((wallpaper) => wallpaper.colorMode === "light");

  const lastScheduled = upcoming.reduce<string | null>(
    (latest, wallpaper) =>
      !latest || wallpaper.date > latest ? wallpaper.date : latest,
    null,
  );

  return {
    total: list.length,
    upcoming: upcoming.length,
    past: past.length,
    light: light.length,
    dark: list.length - light.length,
    lastScheduled,
  };
});

const filterItems = computed(() => [
  { label: "All", value: "all", badge: stats.value.total },
  { label: "Upcoming", value: "upcoming", badge: stats.value.upcoming },
  { label: "Past", value: "past", badge: stats.value.past },
]);

const filteredWallpapers = computed(() => {
  // Today's landscape photo has its own section; its portrait one stays here.
  const list = (wallpapers.value ?? []).filter(
    (wallpaper) => wallpaper.id !== todayWallpaper.value?.id,
  );

  if (filter.value === "upcoming") {
    // Soonest first reads more naturally for the schedule.
    return list
      .filter((wallpaper) => isUpcoming(wallpaper.date))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  if (filter.value === "past") {
    return list.filter((wallpaper) => !isUpcoming(wallpaper.date));
  }

  return list;
});

const groupedWallpapers = computed(() => {
  const groups: { key: string; label: string; items: AdminWallpaper[] }[] = [];

  for (const wallpaper of filteredWallpapers.value) {
    const key = dayjs(wallpaper.date).format("YYYY-MM");
    let group = groups[groups.length - 1];

    if (!group || group.key !== key) {
      group = {
        key,
        label: dayjs(wallpaper.date).format("MMMM YYYY"),
        items: [],
      };
      groups.push(group);
    }

    group.items.push(wallpaper);
  }

  return groups;
});

const previewWallpaper = computed(() =>
  wallpapers.value?.find((wallpaper) => wallpaper.id === previewId.value),
);

const previewOpen = computed({
  get: () => !!previewWallpaper.value,
  set: (value: boolean) => {
    if (!value) {
      previewId.value = null;
    }
  },
});

const cropWallpaper = computed(() =>
  wallpapers.value?.find((wallpaper) => wallpaper.id === cropId.value),
);

const errorMessage = (value: unknown) =>
  value && typeof value === "object" && "data" in value
    ? (value as { data?: { message?: string } }).data?.message
    : undefined;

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
    wallpaper.colorMode = previousValue;

    toast.add({
      title: "Failed to update color mode",
      description:
        errorMessage(patchError) || "Could not update the color mode.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    updatingId.value = null;
  }
};

const toggleColorMode = (wallpaper: AdminWallpaper) =>
  setColorMode(wallpaper, wallpaper.colorMode === "light" ? "dark" : "light");

// Space shots and other photos without real depth look warped with parallax,
// so admins can show any wallpaper flat (the fetch script guesses a default).
const toggleParallax = async (wallpaper: AdminWallpaper) => {
  if (updatingId.value) {
    return;
  }

  const parallax = !wallpaper.parallax;
  wallpaper.parallax = parallax;
  updatingId.value = wallpaper.id;

  try {
    await $fetch(`/api/admin/wallpaper/${wallpaper.id}`, {
      method: "PATCH",
      body: { parallax },
    });

    toast.add({
      title: parallax ? "Parallax on" : "Showing flat",
      description: `${formattedDate(wallpaper.date)} will ${parallax ? "use the parallax effect" : "be shown without parallax"}.`,
      color: "success",
      icon: "material-symbols:check-circle",
    });
  } catch (patchError: unknown) {
    wallpaper.parallax = !parallax;

    toast.add({
      title: "Failed to update parallax",
      description:
        errorMessage(patchError) || "Could not update the parallax setting.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    updatingId.value = null;
  }
};

const parallaxIcon = (wallpaper: AdminWallpaper) =>
  wallpaper.parallax ? "i-lucide-layers" : "i-lucide-square";

const saveFocalY = async (wallpaper: AdminWallpaper, focalY: number) => {
  if (updatingId.value) {
    return;
  }

  updatingId.value = wallpaper.id;

  try {
    await $fetch(`/api/admin/wallpaper/${wallpaper.id}`, {
      method: "PATCH",
      body: { focalY },
    });

    wallpaper.focalY = focalY;
    cropId.value = null;

    toast.add({
      title: "Crop updated",
      description: `${formattedDate(wallpaper.date)} will use the new crop.`,
      color: "success",
      icon: "material-symbols:check-circle",
    });
  } catch (patchError: unknown) {
    toast.add({
      title: "Failed to update crop",
      description: errorMessage(patchError) || "Could not update the crop.",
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

    if (previewId.value === wallpaper.id) {
      previewId.value = null;
    }

    confirmDeleteId.value = null;

    toast.add({
      title: "Wallpaper deleted",
      description: `${formattedDate(wallpaper.date)} removed from schedule.`,
      color: "success",
      icon: "material-symbols:delete-outline",
    });
  } catch (deleteError: unknown) {
    toast.add({
      title: "Delete failed",
      description:
        errorMessage(deleteError) || "Could not delete this wallpaper.",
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
      const index = wallpapers.value.findIndex(
        (item) => item.id === wallpaper.id,
      );

      if (index !== -1) {
        wallpapers.value[index] = updated;
      }
    }

    toast.add({
      title: "Wallpaper regenerated",
      description: `${formattedDate(wallpaper.date)} has a new image now.`,
      color: "success",
      icon: "material-symbols:refresh",
    });
  } catch (regenerateError: unknown) {
    toast.add({
      title: "Regeneration failed",
      description:
        errorMessage(regenerateError) || "Could not replace this wallpaper.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    regeneratingId.value = null;
  }
};
</script>

<template>
  <div class="w-full space-y-8">
    <!-- Header -->
    <div
      class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="space-y-1">
        <h1
          class="text-highlighted font-display text-3xl font-semibold tracking-tight"
        >
          Wallpapers
        </h1>

        <p class="text-muted text-sm">
          Preview, regenerate, and tune the daily wallpapers.
        </p>
      </div>

      <UButton
        size="sm"
        color="neutral"
        variant="outline"
        class="self-start sm:self-auto"
        :icon="
          ultrawide
            ? 'material-symbols:fullscreen-exit'
            : 'material-symbols:fullscreen'
        "
        @click="toggleUltrawide"
      >
        {{ ultrawide ? "Normal width" : "Ultrawide" }}
      </UButton>
    </div>

    <div
      v-if="status === 'pending' && !wallpapers?.length"
      class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
    >
      <USkeleton
        v-for="n in 6"
        :key="n"
        class="aspect-[16/10] w-full rounded-2xl"
      />
    </div>

    <div
      v-else-if="!wallpapers?.length"
      class="bg-default/85 ring-default flex flex-col items-center gap-3 rounded-2xl p-12 text-center shadow-sm ring backdrop-blur-xl"
    >
      <UIcon
        name="material-symbols:image-outline"
        class="text-dimmed size-10"
      />

      <p class="text-muted text-sm">No wallpapers found.</p>
    </div>

    <template v-else>
      <!-- Stats -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-calendar-clock" class="size-3.5" />
            Upcoming
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.upcoming }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-calendar-check" class="size-3.5" />
            Scheduled through
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold">
            {{
              stats.lastScheduled
                ? dayjs(stats.lastScheduled).format("MMM D")
                : "-"
            }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-history" class="size-3.5" />
            Past
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.past }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-sun-moon" class="size-3.5" />
            Light / Dark
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.light }}
            <span class="text-dimmed font-normal">/</span>
            {{ stats.dark }}
          </p>

          <div
            v-if="stats.total"
            class="bg-accented mt-2 flex h-1.5 overflow-hidden rounded-full"
          >
            <div
              class="bg-amber-300"
              :style="{ width: `${(stats.light / stats.total) * 100}%` }"
            />
          </div>
        </div>
      </div>

      <section v-if="todayWallpaper" class="space-y-3">
        <h2 class="text-highlighted text-sm font-semibold">Today</h2>

        <div
          class="group ring-default relative overflow-hidden rounded-3xl shadow-lg ring"
        >
          <div class="relative aspect-[16/9] w-full lg:aspect-[21/9]">
            <img
              :src="sizedUrl(todayWallpaper.url, 2000)"
              :alt="`Wallpaper for ${formattedDate(todayWallpaper.date)}`"
              class="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
              :style="{
                objectPosition: wallpaperObjectPosition(todayWallpaper.focalY),
              }"
            />

            <div
              class="pointer-events-none absolute inset-0"
              :class="vignetteClass(todayWallpaper)"
            />

            <button
              type="button"
              class="absolute inset-0 flex cursor-zoom-in items-center justify-center"
              :aria-label="`Preview wallpaper for ${formattedDate(todayWallpaper.date)}`"
              @click="previewId = todayWallpaper.id"
            >
              <div
                class="-mt-[6%] flex flex-col items-center"
                :class="[
                  textClass(todayWallpaper),
                  shadowClass(todayWallpaper),
                ]"
              >
                <span
                  class="font-display text-6xl leading-none font-semibold tracking-tighter tabular-nums sm:text-7xl lg:text-8xl"
                >
                  {{ clockTime }}
                </span>

                <span
                  class="mt-2 text-lg font-light tracking-tight sm:text-xl lg:text-2xl"
                >
                  {{ formattedDate(todayWallpaper.date) }}
                </span>
              </div>
            </button>

            <div
              class="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/70 to-transparent"
            />

            <div
              class="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between"
            >
              <div class="min-w-0 text-white">
                <p class="line-clamp-1 text-sm font-medium capitalize">
                  {{ todayWallpaper.description }}
                </p>

                <p class="mt-0.5 text-xs text-white/70">
                  <ULink
                    :to="safeHttpUrl(todayWallpaper.portfolioUrl)"
                    target="_blank"
                    class="text-white/90 hover:text-white hover:underline"
                  >
                    {{ todayWallpaper.authorName }}
                  </ULink>

                  <template v-if="placeLabel(todayWallpaper)">
                    · {{ placeLabel(todayWallpaper) }}
                  </template>
                </p>
              </div>

              <div class="flex shrink-0 flex-wrap items-center gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="solid"
                  class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  :icon="
                    todayWallpaper.colorMode === 'light'
                      ? 'i-lucide-sun'
                      : 'i-lucide-moon'
                  "
                  :loading="updatingId === todayWallpaper.id"
                  @click="toggleColorMode(todayWallpaper)"
                >
                  {{ todayWallpaper.colorMode === "light" ? "Light" : "Dark" }}
                  text
                </UButton>

                <UButton
                  size="sm"
                  color="neutral"
                  variant="solid"
                  class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  :icon="parallaxIcon(todayWallpaper)"
                  :loading="updatingId === todayWallpaper.id"
                  @click="toggleParallax(todayWallpaper)"
                >
                  {{ todayWallpaper.parallax ? "Parallax" : "Flat" }}
                </UButton>

                <UButton
                  v-if="todayWallpaper.orientation === 'landscape'"
                  size="sm"
                  color="neutral"
                  variant="solid"
                  class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  icon="i-lucide-crop"
                  @click="cropId = todayWallpaper.id"
                >
                  Crop
                </UButton>

                <UButton
                  size="sm"
                  color="neutral"
                  variant="solid"
                  class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  icon="material-symbols:refresh"
                  :loading="regeneratingId === todayWallpaper.id"
                  @click="regenerateWallpaper(todayWallpaper)"
                >
                  Regenerate
                </UButton>

                <UButton
                  :to="todayWallpaper.unsplashUrl"
                  target="_blank"
                  size="sm"
                  color="neutral"
                  variant="solid"
                  class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                  icon="material-symbols:open-in-new"
                  aria-label="Open on Unsplash"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="space-y-6">
        <div
          class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <h2 class="text-highlighted text-sm font-semibold">Schedule</h2>

          <UTabs
            v-model="filter"
            :items="filterItems"
            :content="false"
            color="neutral"
            size="sm"
            class="w-full sm:w-auto"
          />
        </div>

        <div
          v-if="!groupedWallpapers.length"
          class="bg-default/85 text-muted ring-default rounded-2xl p-10 text-center text-sm shadow-sm ring backdrop-blur-xl"
        >
          Nothing here.
        </div>

        <div
          v-for="group in groupedWallpapers"
          :key="group.key"
          class="space-y-3"
        >
          <div class="flex items-center gap-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              {{ group.label }}
            </h3>

            <div class="border-default flex-1 border-t" />

            <span class="text-dimmed text-xs tabular-nums">
              {{ group.items.length }}
            </span>
          </div>

          <div
            class="grid grid-cols-1 gap-5 sm:grid-cols-2"
            :class="
              ultrawide
                ? 'lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                : 'lg:grid-cols-3'
            "
          >
            <article
              v-for="wallpaper in group.items"
              :key="wallpaper.id"
              class="group bg-default/90 ring-default hover:ring-accented flex flex-col overflow-hidden rounded-2xl shadow-sm ring backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-lg"
              :class="
                !isUpcoming(wallpaper.date) && 'opacity-90 hover:opacity-100'
              "
            >
              <div class="relative aspect-[16/10] w-full overflow-hidden">
                <img
                  :src="sizedUrl(wallpaper.url, 900)"
                  :alt="`Wallpaper for ${formattedDate(wallpaper.date)}`"
                  loading="lazy"
                  class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  :style="{
                    objectPosition: wallpaperObjectPosition(wallpaper.focalY),
                  }"
                />

                <div
                  class="pointer-events-none absolute inset-0"
                  :class="vignetteClass(wallpaper)"
                />

                <button
                  type="button"
                  class="absolute inset-0 flex cursor-zoom-in items-center justify-center"
                  :aria-label="`Preview wallpaper for ${formattedDate(wallpaper.date)}`"
                  @click="previewId = wallpaper.id"
                >
                  <div
                    class="-mt-[8%] flex flex-col items-center"
                    :class="[textClass(wallpaper), shadowClass(wallpaper)]"
                  >
                    <span
                      class="font-display text-4xl leading-none font-semibold tracking-tighter tabular-nums"
                    >
                      {{ clockTime }}
                    </span>

                    <span class="mt-1 text-sm font-light">
                      {{ formattedDate(wallpaper.date) }}
                    </span>
                  </div>
                </button>

                <div class="absolute top-3 left-3 flex gap-1.5">
                  <UBadge
                    :color="isUpcoming(wallpaper.date) ? 'primary' : 'neutral'"
                    variant="solid"
                    size="sm"
                    class="shadow-sm"
                    :label="relativeDay(wallpaper.date)"
                  />

                  <UBadge
                    v-if="wallpaper.orientation === 'portrait'"
                    color="neutral"
                    variant="solid"
                    size="sm"
                    class="shadow-sm"
                    icon="i-lucide-smartphone"
                    label="Phone"
                  />
                </div>

                <UTooltip
                  :text="
                    wallpaper.parallax
                      ? 'Parallax on - click to show flat'
                      : 'Shown flat - click to use parallax'
                  "
                >
                  <button
                    type="button"
                    class="absolute top-3 right-12 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/35 text-white shadow-sm ring-1 ring-white/20 backdrop-blur-md transition hover:bg-black/55 disabled:cursor-wait"
                    :disabled="updatingId === wallpaper.id"
                    :aria-label="
                      wallpaper.parallax
                        ? 'Show without parallax'
                        : 'Use the parallax effect'
                    "
                    @click="toggleParallax(wallpaper)"
                  >
                    <UIcon :name="parallaxIcon(wallpaper)" class="size-4" />
                  </button>
                </UTooltip>

                <UTooltip
                  :text="`Text is ${wallpaper.colorMode} - click to switch`"
                >
                  <button
                    type="button"
                    class="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/35 text-white shadow-sm ring-1 ring-white/20 backdrop-blur-md transition hover:bg-black/55 disabled:cursor-wait"
                    :disabled="updatingId === wallpaper.id"
                    :aria-label="`Switch to ${wallpaper.colorMode === 'light' ? 'dark' : 'light'} mode`"
                    @click="toggleColorMode(wallpaper)"
                  >
                    <UIcon
                      :name="
                        updatingId === wallpaper.id
                          ? 'i-lucide-loader-circle'
                          : wallpaper.colorMode === 'light'
                            ? 'i-lucide-sun'
                            : 'i-lucide-moon'
                      "
                      class="size-4"
                      :class="updatingId === wallpaper.id && 'animate-spin'"
                    />
                  </button>
                </UTooltip>

                <div
                  v-if="regeneratingId === wallpaper.id"
                  class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-sm text-white backdrop-blur-sm"
                >
                  <UIcon
                    name="i-lucide-loader-circle"
                    class="size-6 animate-spin"
                  />
                  Finding a new image…
                </div>
              </div>

              <div class="flex flex-1 flex-col gap-3 p-4">
                <div class="min-w-0 space-y-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <p class="text-highlighted text-sm font-semibold">
                      {{ shortDate(wallpaper.date) }}
                    </p>

                    <p
                      v-if="placeLabel(wallpaper)"
                      class="text-dimmed flex min-w-0 items-center gap-1 text-xs"
                    >
                      <UIcon name="i-lucide-map-pin" class="size-3 shrink-0" />

                      <span class="truncate">{{ placeLabel(wallpaper) }}</span>
                    </p>
                  </div>

                  <p
                    class="text-toned line-clamp-2 text-sm first-letter:uppercase"
                  >
                    {{ wallpaper.description }}
                  </p>
                </div>

                <div
                  class="border-default mt-auto flex items-center justify-between gap-2 border-t pt-3"
                >
                  <ULink
                    :to="safeHttpUrl(wallpaper.portfolioUrl)"
                    target="_blank"
                    class="text-muted hover:text-highlighted min-w-0 truncate text-xs"
                  >
                    {{ wallpaper.authorName }}
                  </ULink>

                  <div class="flex shrink-0 items-center gap-0.5">
                    <UTooltip
                      v-if="wallpaper.orientation === 'landscape'"
                      text="Adjust crop"
                    >
                      <UButton
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        icon="i-lucide-crop"
                        aria-label="Adjust crop"
                        @click="cropId = wallpaper.id"
                      />
                    </UTooltip>

                    <UTooltip text="Regenerate">
                      <UButton
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        icon="material-symbols:refresh"
                        aria-label="Regenerate"
                        :loading="regeneratingId === wallpaper.id"
                        @click="regenerateWallpaper(wallpaper)"
                      />
                    </UTooltip>

                    <UTooltip text="Open on Unsplash">
                      <UButton
                        :to="wallpaper.unsplashUrl"
                        target="_blank"
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        icon="material-symbols:open-in-new"
                        aria-label="Open on Unsplash"
                      />
                    </UTooltip>

                    <UPopover
                      :open="confirmDeleteId === wallpaper.id"
                      @update:open="
                        (open: boolean) =>
                          (confirmDeleteId = open ? wallpaper.id : null)
                      "
                    >
                      <UButton
                        size="sm"
                        color="error"
                        variant="ghost"
                        icon="material-symbols:delete-outline"
                        aria-label="Delete"
                        :loading="deletingId === wallpaper.id"
                      />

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
                              @click="confirmDeleteId = null"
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
            </article>
          </div>
        </div>
      </section>
    </template>

    <WallpaperCropModal
      v-if="cropWallpaper"
      :key="cropWallpaper.id"
      :open="true"
      :image-url="sizedUrl(cropWallpaper.url, 1200)"
      :focal-y="cropWallpaper.focalY"
      :saving="updatingId === cropWallpaper.id"
      @update:open="(open: boolean) => !open && (cropId = null)"
      @save="(focalY: number) => saveFocalY(cropWallpaper!, focalY)"
    />

    <UModal
      v-model:open="previewOpen"
      fullscreen
      :title="previewWallpaper ? formattedDate(previewWallpaper.date) : ''"
      :ui="{ content: 'bg-black', header: 'hidden', body: 'p-0 sm:p-0' }"
    >
      <template #body>
        <div
          v-if="previewWallpaper"
          class="relative h-full w-full overflow-hidden"
        >
          <img
            :src="previewWallpaper.url"
            :alt="`Wallpaper for ${formattedDate(previewWallpaper.date)}`"
            class="absolute inset-0 h-full w-full object-cover"
            :style="{
              objectPosition: wallpaperObjectPosition(previewWallpaper.focalY),
            }"
          />

          <div
            class="pointer-events-none absolute inset-0"
            :class="vignetteClass(previewWallpaper)"
          />

          <div
            class="absolute inset-x-0 top-[30%] flex -translate-y-1/2 justify-center px-4"
          >
            <div
              class="flex flex-col items-center"
              :class="[
                textClass(previewWallpaper),
                shadowClass(previewWallpaper),
              ]"
            >
              <span
                class="font-display text-8xl leading-none font-semibold tracking-tighter tabular-nums md:text-9xl"
              >
                {{ clockTime }}
              </span>

              <span class="mt-3 text-2xl font-light tracking-tight md:text-3xl">
                {{ formattedDate(previewWallpaper.date) }}
              </span>
            </div>
          </div>

          <div
            class="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-black/75 to-transparent p-6 pt-20 text-white sm:flex-row sm:items-end sm:justify-between"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium first-letter:uppercase">
                {{ previewWallpaper.description }}
              </p>

              <p class="mt-0.5 text-xs text-white/70">
                {{ previewWallpaper.authorName }} (@{{
                  previewWallpaper.username
                }})
                <template v-if="placeLabel(previewWallpaper)">
                  · {{ placeLabel(previewWallpaper) }}
                </template>
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <UButton
                size="sm"
                color="neutral"
                variant="solid"
                class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                :icon="
                  previewWallpaper.colorMode === 'light'
                    ? 'i-lucide-sun'
                    : 'i-lucide-moon'
                "
                :loading="updatingId === previewWallpaper.id"
                @click="toggleColorMode(previewWallpaper)"
              >
                {{ previewWallpaper.colorMode === "light" ? "Light" : "Dark" }}
                text
              </UButton>

              <UButton
                size="sm"
                color="neutral"
                variant="solid"
                class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                :icon="parallaxIcon(previewWallpaper)"
                :loading="updatingId === previewWallpaper.id"
                @click="toggleParallax(previewWallpaper)"
              >
                {{ previewWallpaper.parallax ? "Parallax" : "Flat" }}
              </UButton>

              <UButton
                size="sm"
                color="neutral"
                variant="solid"
                class="bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                icon="i-lucide-x"
                aria-label="Close preview"
                @click="previewId = null"
              />
            </div>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
