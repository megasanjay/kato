<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
  layout: "settings",
});

useSeoMeta({
  title: "Wallpaper Details",
});

type CurrentWallpaper = {
  username: string;
  city: string;
  country: string;
  date: string;
  description: string;
  url: string;
  unsplashUrl: string;
  authorName: string;
  portfolioUrl: string;
  blurhash: string;
};

const dayjs = useDayjs();
const toast = useToast();
const today = dayjs().format("YYYY-MM-DD");

const { data, error, status } = await useFetch<CurrentWallpaper>(
  `/api/wallpaper/${today}`,
  {
    method: "GET",
    transform: (value) =>
      typeof value === "string"
        ? (JSON.parse(value) as CurrentWallpaper)
        : value,
  },
);

if (error.value) {
  toast.add({
    title: "Unable to load wallpaper details",
    description:
      error.value.data?.message ||
      "An error occurred while loading the current wallpaper.",
    color: "error",
  });
}

const wallpaper = computed(() => data.value);

const formattedDate = computed(() => {
  if (!wallpaper.value?.date) {
    return "-";
  }

  return dayjs(wallpaper.value.date).format("dddd, MMMM D, YYYY");
});

const location = computed(() => {
  if (!wallpaper.value) {
    return "Unknown location";
  }

  const parts = [wallpaper.value.city, wallpaper.value.country].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : "Unknown location";
});

const hasUnsplashLink = computed(() =>
  Boolean(wallpaper.value?.unsplashUrl?.trim()),
);

const hasPortfolioLink = computed(() =>
  Boolean(wallpaper.value?.portfolioUrl?.trim()),
);
</script>

<template>
  <div class="space-y-6">
    <UPageHeader
      title="Wallpaper Details"
      description="More information about the current wallpaper shown in Kato."
    />

    <UCard>
      <div
        v-if="status === 'pending' && !wallpaper"
        class="text-muted py-6 text-center text-sm"
      >
        Loading wallpaper details...
      </div>

      <div v-else-if="!wallpaper" class="text-muted py-6 text-center text-sm">
        No wallpaper details are available for today.
      </div>

      <div
        v-else
        class="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-8"
      >
        <div class="ring-default overflow-hidden rounded-xl ring">
          <img
            :src="wallpaper.url"
            :alt="`Wallpaper for ${formattedDate}`"
            class="aspect-[4/3] h-full w-full object-cover"
          />
        </div>

        <div class="flex flex-col gap-5">
          <div class="space-y-1">
            <p class="text-muted text-xs font-medium tracking-wide uppercase">
              Date
            </p>

            <p class="text-default text-sm">
              {{ formattedDate }}
            </p>
          </div>

          <div class="space-y-1">
            <p class="text-muted text-xs font-medium tracking-wide uppercase">
              Description
            </p>

            <p class="text-default text-sm">
              {{ wallpaper.description || "No description available." }}
            </p>
          </div>

          <div class="space-y-1">
            <p class="text-muted text-xs font-medium tracking-wide uppercase">
              Photographer
            </p>

            <p class="text-default text-sm">
              {{ wallpaper.authorName || "Unknown author" }}
              <span v-if="wallpaper.username" class="text-muted">
                ({{ wallpaper.username }})
              </span>
            </p>
          </div>

          <div class="space-y-1">
            <p class="text-muted text-xs font-medium tracking-wide uppercase">
              Location
            </p>

            <p class="text-default text-sm">
              {{ location }}
            </p>
          </div>

          <div class="mt-auto flex flex-wrap gap-2 pt-2">
            <UButton
              v-if="hasUnsplashLink"
              :to="wallpaper.unsplashUrl"
              target="_blank"
              color="neutral"
              variant="solid"
              icon="material-symbols:open-in-new"
            >
              View on Unsplash
            </UButton>

            <UButton
              v-if="hasPortfolioLink"
              :to="wallpaper.portfolioUrl"
              target="_blank"
              color="neutral"
              variant="outline"
              icon="material-symbols:link"
            >
              Author Portfolio
            </UButton>
          </div>
        </div>
      </div>
    </UCard>
  </div>
</template>
