<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
  layout: "admin",
});

useSeoMeta({
  title: "RSS | Admin",
});

type AdminRssFeed = {
  id: string;
  title: string;
  url: string;
  bypassCache: boolean;
  subscriberCount: number;
  itemCount: number;
  lastFetchedAt: string | null;
  latestItemDate: string | null;
  createdAt: string;
  isStale: boolean;
};

type AdminRssResponse = {
  limits: {
    itemsPerFeed: number;
    staleHours: number;
    refreshMinutes: number;
  };
  feeds: AdminRssFeed[];
};

type AdminRssFeedDetail = {
  id: string;
  recentItems: { id: string; title: string; link: string; pubDate: string }[];
  subscribers: {
    id: string;
    username: string;
    firstName: string;
    subscribedAt: string;
  }[];
};

type FeedFilter = "all" | "stale" | "empty" | "fast";

const dayjs = useDayjs();
const toast = useToast();
const { user } = useUserSession();

watchEffect(() => {
  if (import.meta.client && user.value && !user.value.admin) {
    navigateTo("/");
  }
});

const {
  data,
  error,
  status,
  refresh: reload,
} = await useFetch<AdminRssResponse>(
  "/api/admin/rss",
  {
    method: "GET",
  },
);

if (error.value) {
  toast.add({
    title: "Unable to load RSS status",
    description:
      error.value.data?.message ||
      "An error occurred while fetching RSS monitoring data.",
    icon: "material-symbols:error",
    color: "error",
  });
}

const ultrawide = useState("admin-ultrawide", () => false);
const search = ref("");
const filter = ref<FeedFilter>("all");
const selectedId = ref<string | null>(null);
const togglingId = ref<string | null>(null);
// "all" while refreshing every feed, or the id of the one feed being refreshed.
const refreshingId = ref<string | null>(null);

const feeds = computed(() => data.value?.feeds ?? []);
const limits = computed(() => data.value?.limits);

const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const feedName = (feed: AdminRssFeed) =>
  feed.title?.trim() || hostname(feed.url);

const formatDateTime = (value: string) =>
  dayjs(value).format("MMM D, YYYY h:mm A");

const relative = (value: string | null, fallback = "Never") =>
  value ? dayjs(value).fromNow() : fallback;

const isEmpty = (feed: AdminRssFeed) => feed.itemCount === 0;

const itemPercent = (feed: AdminRssFeed) => {
  const max = limits.value?.itemsPerFeed ?? 0;

  return max ? Math.min(100, Math.round((feed.itemCount / max) * 100)) : 0;
};

type FeedState = {
  label: string;
  color: "success" | "warning" | "error";
  icon: string;
};

const feedState = (feed: AdminRssFeed): FeedState => {
  if (!feed.lastFetchedAt) {
    return {
      label: "Never fetched",
      color: "error",
      icon: "i-lucide-circle-x",
    };
  }

  if (feed.isStale) {
    return { label: "Stale", color: "warning", icon: "i-lucide-clock-alert" };
  }

  if (isEmpty(feed)) {
    return { label: "Empty", color: "warning", icon: "i-lucide-inbox" };
  }

  return { label: "Fresh", color: "success", icon: "i-lucide-circle-check" };
};

const stats = computed(() => ({
  total: feeds.value.length,
  stale: feeds.value.filter((feed) => feed.isStale).length,
  empty: feeds.value.filter(isEmpty).length,
  fast: feeds.value.filter((feed) => feed.bypassCache).length,
  subscriptions: feeds.value.reduce(
    (sum, feed) => sum + feed.subscriberCount,
    0,
  ),
}));

const filterItems = computed(() => [
  { label: "All", value: "all", badge: stats.value.total },
  { label: "Stale", value: "stale", badge: stats.value.stale },
  { label: "Empty", value: "empty", badge: stats.value.empty },
  { label: "Fast refresh", value: "fast", badge: stats.value.fast },
]);

const filteredFeeds = computed(() => {
  const query = search.value.trim().toLowerCase();

  return feeds.value.filter((feed) => {
    if (filter.value === "stale" && !feed.isStale) return false;
    if (filter.value === "empty" && !isEmpty(feed)) return false;
    if (filter.value === "fast" && !feed.bypassCache) return false;

    if (!query) return true;

    return (
      feedName(feed).toLowerCase().includes(query) ||
      feed.url.toLowerCase().includes(query)
    );
  });
});

const selectedFeed = computed(() =>
  feeds.value.find((feed) => feed.id === selectedId.value),
);

const detailsOpen = computed({
  get: () => !!selectedFeed.value,
  set: (value: boolean) => {
    if (!value) {
      selectedId.value = null;
    }
  },
});

// Recent items and subscribers load lazily when a feed is opened.
const {
  data: detail,
  status: detailStatus,
  execute: loadDetail,
} = useFetch<AdminRssFeedDetail>(() => `/api/admin/rss/${selectedId.value}`, {
  immediate: false,
  watch: false,
});

watch(selectedId, (id) => {
  if (id) {
    loadDetail();
  }
});

const currentDetail = computed(() =>
  detail.value?.id === selectedId.value ? detail.value : null,
);

const refreshFeeds = async (feed?: AdminRssFeed) => {
  if (refreshingId.value) {
    return;
  }

  refreshingId.value = feed?.id ?? "all";

  try {
    const result = await $fetch<{
      total: number;
      refreshed: number;
      failed: number;
    }>("/api/admin/rss/refresh", {
      method: "POST",
      body: { feedId: feed?.id },
    });

    await reload();

    if (feed?.id === selectedId.value) {
      await loadDetail();
    }

    const skipped = result.total - result.refreshed - result.failed;

    toast.add({
      title: result.failed ? "Refresh finished with errors" : "Feeds refreshed",
      description: feed
        ? result.failed
          ? `${feedName(feed)} could not be fetched. Check the server logs.`
          : `${feedName(feed)} was refreshed.`
        : `${result.refreshed} refreshed, ${result.failed} failed${skipped ? `, ${skipped} already in progress` : ""}.`,
      color: result.failed ? "warning" : "success",
      icon: result.failed
        ? "material-symbols:warning"
        : "material-symbols:check-circle",
    });
  } catch (cause) {
    console.error("Failed to refresh RSS feeds:", cause);

    toast.add({
      title: "Failed to refresh",
      description: "Could not refresh feeds. Please try again.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    refreshingId.value = null;
  }
};

const toggleBypassCache = async (feed: AdminRssFeed) => {
  if (togglingId.value) {
    return;
  }

  const bypassCache = !feed.bypassCache;
  feed.bypassCache = bypassCache;
  togglingId.value = feed.id;

  try {
    await $fetch(`/api/admin/rss/${feed.id}`, {
      method: "PATCH",
      body: { bypassCache },
    });

    toast.add({
      title: bypassCache ? "Fast refresh on" : "Regular refresh",
      description: bypassCache
        ? `${feedName(feed)} skips the cache freshness check on every refresh run.`
        : `${feedName(feed)} only refreshes once it goes stale.`,
      color: "success",
      icon: "material-symbols:check-circle",
    });
  } catch (cause) {
    feed.bypassCache = !bypassCache;
    console.error("Failed to toggle bypass cache for feed:", cause);

    toast.add({
      title: "Failed to update feed",
      description: "Could not update this feed setting. Please try again.",
      color: "error",
      icon: "material-symbols:error",
    });
  } finally {
    togglingId.value = null;
  }
};
</script>

<template>
  <div class="w-full space-y-8">
    <!-- Header -->
    <div
      class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="space-y-1">
        <h1
          class="text-highlighted font-display text-3xl font-semibold tracking-tight"
        >
          RSS
        </h1>

        <p class="text-muted text-sm">
          Health of every subscribed feed across all users.
          <template v-if="limits">
            Feeds go stale after {{ limits.staleHours }}h and keep the newest
            {{ limits.itemsPerFeed }} items.
          </template>
        </p>
      </div>

      <UButton
        v-if="feeds.length"
        label="Refresh all"
        icon="i-lucide-refresh-cw"
        color="neutral"
        variant="subtle"
        class="shrink-0"
        :loading="refreshingId === 'all'"
        :disabled="!!refreshingId"
        @click="refreshFeeds()"
      />
    </div>

    <div
      v-if="status === 'pending' && !data"
      class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      <USkeleton v-for="n in 6" :key="n" class="h-36 w-full rounded-2xl" />
    </div>

    <div
      v-else-if="!feeds.length"
      class="bg-default/85 ring-default flex flex-col items-center gap-3 rounded-2xl p-12 text-center shadow-sm ring backdrop-blur-xl"
    >
      <UIcon name="material-symbols:rss-feed" class="text-dimmed size-10" />

      <p class="text-muted text-sm">No subscribed RSS feeds found.</p>
    </div>

    <template v-else>
      <!-- Stats -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-rss" class="size-3.5" />
            Subscribed feeds
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.total }}
          </p>

          <p class="text-dimmed mt-0.5 text-xs">
            {{ stats.subscriptions }} subscriptions
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-clock-alert" class="size-3.5" />
            Stale
          </p>

          <p
            class="mt-1 text-2xl font-semibold tabular-nums"
            :class="stats.stale ? 'text-warning' : 'text-highlighted'"
          >
            {{ stats.stale }}
          </p>

          <div class="bg-accented mt-2 flex h-1.5 overflow-hidden rounded-full">
            <div
              class="bg-warning"
              :style="{ width: `${(stats.stale / stats.total) * 100}%` }"
            />
          </div>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-inbox" class="size-3.5" />
            Empty
          </p>

          <p
            class="mt-1 text-2xl font-semibold tabular-nums"
            :class="stats.empty ? 'text-warning' : 'text-highlighted'"
          >
            {{ stats.empty }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-zap" class="size-3.5" />
            Fast refresh
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.fast }}
          </p>
        </div>
      </div>

      <!-- Feeds -->
      <section class="space-y-4">
        <div
          class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Search by title or URL"
            size="sm"
            class="w-full lg:w-72"
            :ui="{ base: 'bg-default/85 backdrop-blur-xl' }"
          />

          <UTabs
            v-model="filter"
            :items="filterItems"
            :content="false"
            color="neutral"
            size="sm"
            class="w-full lg:w-auto"
          />
        </div>

        <div
          v-if="!filteredFeeds.length"
          class="bg-default/85 text-muted ring-default rounded-2xl p-10 text-center text-sm shadow-sm ring backdrop-blur-xl"
        >
          Nothing here.
        </div>

        <div
          v-else
          class="grid grid-cols-1 gap-3 md:grid-cols-2"
          :class="
            ultrawide ? 'xl:grid-cols-3 2xl:grid-cols-4' : 'xl:grid-cols-3'
          "
        >
          <button
            v-for="feed in filteredFeeds"
            :key="feed.id"
            type="button"
            class="group bg-default/90 ring-default hover:ring-accented flex cursor-pointer flex-col gap-4 rounded-2xl p-4 text-left shadow-sm ring backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-lg"
            :class="selectedId === feed.id && 'ring-primary hover:ring-primary'"
            @click="selectedId = feed.id"
          >
            <div class="flex items-start gap-3">
              <div
                class="bg-elevated text-muted flex size-10 shrink-0 items-center justify-center rounded-xl"
              >
                <UIcon name="i-lucide-rss" class="size-5" />
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <p class="text-highlighted truncate text-sm font-semibold">
                    {{ feedName(feed) }}
                  </p>

                  <UTooltip v-if="feed.bypassCache" text="Fast refresh">
                    <UIcon
                      name="i-lucide-zap"
                      class="text-warning size-3.5 shrink-0"
                    />
                  </UTooltip>
                </div>

                <p class="text-muted truncate text-xs">
                  {{ hostname(feed.url) }}
                </p>
              </div>

              <UBadge
                :label="feedState(feed).label"
                :icon="feedState(feed).icon"
                :color="feedState(feed).color"
                variant="subtle"
                size="sm"
                class="shrink-0"
              />
            </div>

            <div>
              <div
                class="text-muted flex items-baseline justify-between text-xs"
              >
                <span>Items</span>

                <span class="text-toned tabular-nums">
                  {{ feed.itemCount }}
                  <span class="text-dimmed">/ {{ limits?.itemsPerFeed }}</span>
                </span>
              </div>

              <div class="bg-accented mt-1 h-1 overflow-hidden rounded-full">
                <div
                  class="bg-primary h-full rounded-full"
                  :style="{ width: `${itemPercent(feed)}%` }"
                />
              </div>
            </div>

            <div
              class="border-default text-dimmed flex items-center justify-between gap-2 border-t pt-3 text-xs"
            >
              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-refresh-cw" class="size-3" />
                {{ relative(feed.lastFetchedAt) }}
              </span>

              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-users" class="size-3" />
                {{ feed.subscriberCount }}
              </span>
            </div>
          </button>
        </div>
      </section>
    </template>

    <!-- Details -->
    <USlideover
      v-model:open="detailsOpen"
      :title="selectedFeed ? feedName(selectedFeed) : ''"
      :description="selectedFeed?.url"
      :ui="{ content: 'max-w-md' }"
    >
      <template #header>
        <div v-if="selectedFeed" class="flex w-full items-center gap-3">
          <div
            class="bg-elevated text-muted flex size-11 shrink-0 items-center justify-center rounded-xl"
          >
            <UIcon name="i-lucide-rss" class="size-5" />
          </div>

          <div class="min-w-0 flex-1">
            <h2 class="text-highlighted truncate text-base font-semibold">
              {{ feedName(selectedFeed) }}
            </h2>

            <p class="text-muted truncate text-sm">
              {{ hostname(selectedFeed.url) }}
            </p>
          </div>

          <UButton
            :to="safeHttpUrl(selectedFeed.url)"
            target="_blank"
            color="neutral"
            variant="ghost"
            icon="material-symbols:open-in-new"
            aria-label="Open feed URL"
          />

          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            aria-label="Close details"
            @click="selectedId = null"
          />
        </div>
      </template>

      <template #body>
        <div v-if="selectedFeed" class="space-y-6">
          <!-- Status -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Status
            </h3>

            <dl class="divide-default divide-y text-sm">
              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Health</dt>

                <dd>
                  <UBadge
                    :label="feedState(selectedFeed).label"
                    :icon="feedState(selectedFeed).icon"
                    :color="feedState(selectedFeed).color"
                    variant="subtle"
                    size="sm"
                  />
                </dd>
              </div>

              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">Last fetched</dt>

                <dd class="text-highlighted text-right">
                  {{ relative(selectedFeed.lastFetchedAt) }}
                  <span
                    v-if="selectedFeed.lastFetchedAt"
                    class="text-dimmed block text-xs"
                  >
                    {{ formatDateTime(selectedFeed.lastFetchedAt) }}
                  </span>
                </dd>
              </div>

              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">Newest item</dt>

                <dd class="text-highlighted text-right">
                  {{ relative(selectedFeed.latestItemDate, "-") }}
                  <span
                    v-if="selectedFeed.latestItemDate"
                    class="text-dimmed block text-xs"
                  >
                    {{ formatDateTime(selectedFeed.latestItemDate) }}
                  </span>
                </dd>
              </div>

              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">Added</dt>

                <dd class="text-highlighted">
                  {{ formatDateTime(selectedFeed.createdAt) }}
                </dd>
              </div>
            </dl>

            <div>
              <div class="flex items-center justify-between text-sm">
                <span class="text-muted">Stored items</span>

                <span class="text-muted tabular-nums">
                  {{ selectedFeed.itemCount }}
                  <span class="text-dimmed">
                    / {{ limits?.itemsPerFeed }}
                  </span>
                </span>
              </div>

              <UProgress
                :model-value="itemPercent(selectedFeed)"
                size="sm"
                class="mt-2"
              />
            </div>
          </section>

          <!-- Refresh -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Refresh
            </h3>

            <div
              class="ring-default flex items-start justify-between gap-4 rounded-xl p-3 ring"
              :class="
                selectedFeed.bypassCache ? 'bg-warning/10' : 'bg-elevated'
              "
            >
              <div class="min-w-0">
                <p class="text-highlighted text-sm font-medium">Fast refresh</p>

                <p class="text-muted mt-0.5 text-xs">
                  {{
                    selectedFeed.bypassCache
                      ? "Fetched on every refresh run, ignoring the stale check."
                      : `Fetched only once it is older than ${limits?.staleHours}h.`
                  }}
                </p>
              </div>

              <USwitch
                :model-value="selectedFeed.bypassCache"
                :loading="togglingId === selectedFeed.id"
                :disabled="togglingId === selectedFeed.id"
                color="warning"
                aria-label="Fast refresh"
                @update:model-value="toggleBypassCache(selectedFeed)"
              />
            </div>

            <UButton
              label="Refresh now"
              icon="i-lucide-refresh-cw"
              color="neutral"
              variant="subtle"
              block
              :loading="refreshingId === selectedFeed.id"
              :disabled="!!refreshingId"
              @click="refreshFeeds(selectedFeed)"
            />
          </section>

          <!-- Recent items -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Recent items
            </h3>

            <div
              v-if="!currentDetail && detailStatus === 'pending'"
              class="space-y-2"
            >
              <USkeleton v-for="n in 4" :key="n" class="h-10 w-full" />
            </div>

            <p
              v-else-if="!currentDetail?.recentItems.length"
              class="text-muted text-sm"
            >
              No items stored for this feed.
            </p>

            <ul v-else class="divide-default divide-y">
              <li v-for="item in currentDetail.recentItems" :key="item.id">
                <ULink
                  :to="safeHttpUrl(item.link)"
                  target="_blank"
                  class="hover:bg-elevated/60 -mx-2 block rounded-lg px-2 py-2"
                >
                  <p class="text-highlighted line-clamp-2 text-sm">
                    {{ item.title }}
                  </p>

                  <p class="text-dimmed mt-0.5 text-xs">
                    {{ relative(item.pubDate) }}
                  </p>
                </ULink>
              </li>
            </ul>
          </section>

          <!-- Subscribers -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Subscribers ({{ selectedFeed.subscriberCount }})
            </h3>

            <div
              v-if="!currentDetail && detailStatus === 'pending'"
              class="space-y-2"
            >
              <USkeleton v-for="n in 2" :key="n" class="h-8 w-full" />
            </div>

            <ul v-else-if="currentDetail" class="space-y-2">
              <li
                v-for="subscriber in currentDetail.subscribers"
                :key="subscriber.id"
                class="flex items-center gap-2.5 text-sm"
              >
                <UAvatar
                  :text="
                    (subscriber.firstName || subscriber.username)
                      .charAt(0)
                      .toUpperCase()
                  "
                  size="xs"
                />

                <span class="text-highlighted min-w-0 flex-1 truncate">
                  {{ subscriber.firstName || subscriber.username }}
                  <span class="text-muted">@{{ subscriber.username }}</span>
                </span>

                <span class="text-dimmed shrink-0 text-xs">
                  {{ relative(subscriber.subscribedAt) }}
                </span>
              </li>
            </ul>
          </section>
        </div>
      </template>
    </USlideover>
  </div>
</template>
