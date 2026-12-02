<script lang="ts" setup>
import type { RssFeedResponse } from "~/composables/useRssAutoRefresh";

definePageMeta({
  middleware: ["auth"],
  layout: "settings",
});

useSeoMeta({
  title: "RSS Feeds",
});

type RssSubscription = {
  id: string;
  title: string;
  url: string;
  subscribedAt: string;
  itemCount: number;
  lastFetchedAt: string | null;
};

type RssSuggestion = {
  id: string;
  title: string;
  url: string;
  subscriberCount: number;
};

type RssFeedItem = {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  description: string;
  feedId: string;
  feedUrl: string;
  feedTitle: string;
};

const {
  public: { limits },
} = useRuntimeConfig();
const FEED_LIMIT = limits.rss.userFeedLimit;

const toast = useToast();
const dayjs = useDayjs();

const feedUrl = ref("");
const addError = ref<string | null>(null);
const isAdding = ref(false);
const removingFeedId = ref<string | null>(null);
const addingSuggestionId = ref<string | null>(null);
const confirmFeedId = ref<string | null>(null);
const selectedFeedId = ref<string | null>(null);

const {
  data: itemsData,
  error: itemsError,
  status: itemsStatus,
  refresh: refreshItems,
} = await useFetch<RssFeedResponse<RssFeedItem>>("/api/rss", {
  // Filtering asks the server for that feed's own latest posts, since the
  // unfiltered list only holds the newest posts across every feed.
  query: computed(() =>
    selectedFeedId.value ? { feedId: selectedFeedId.value } : {},
  ),
});

const {
  data: subscriptionsData,
  error: subscriptionsError,
  status: subscriptionsStatus,
  refresh: refreshSubscriptions,
} = await useFetch<RssSubscription[]>("/api/rss/subscriptions");

// Refreshes stale feeds, then reloads the posts and the subscription list's
// post counts and "Updated" times.
useRssAutoRefresh(itemsData, () =>
  Promise.all([refreshItems(), refreshSubscriptions()]),
);

// Not critical to the page, so it loads lazily and fails quietly.
const { data: suggestionsData, refresh: refreshSuggestions } = useFetch<
  RssSuggestion[]
>("/api/rss/suggestions", { lazy: true, default: () => [] });

if (subscriptionsError.value) {
  toast.add({
    title: "Unable to load subscriptions",
    description:
      subscriptionsError.value.data?.message ||
      "An error occurred while loading your RSS subscriptions.",
    color: "error",
  });
}

if (itemsError.value) {
  toast.add({
    title: "Unable to load feed items",
    description:
      itemsError.value.data?.message ||
      "An error occurred while loading recent RSS items.",
    color: "error",
  });
}

const subscriptions = computed(() => subscriptionsData.value ?? []);
const items = computed(() => itemsData.value?.items ?? []);
const suggestions = computed(() => suggestionsData.value ?? []);

const isFull = computed(() => subscriptions.value.length >= FEED_LIMIT);
const usage = computed(() =>
  Math.min(subscriptions.value.length / FEED_LIMIT, 1),
);

const hostnameOf = feedHostname;
const avatarFor = feedAvatar;

const feedName = (feed: { title: string; url: string }) =>
  feed.title.trim() || hostnameOf(feed.url);

// Drop the filter if the selected feed goes away (e.g. after unsubscribing).
watch(subscriptions, (list) => {
  if (
    selectedFeedId.value &&
    !list.some(({ id }) => id === selectedFeedId.value)
  ) {
    selectedFeedId.value = null;
  }
});

const feedFilters = computed<
  { id: string | null; label: string; avatar?: string }[]
>(() => [
  { id: null, label: "All feeds" },
  ...subscriptions.value.map((feed) => ({
    id: feed.id,
    label: feedName(feed),
    avatar: avatarFor(feed.url),
  })),
]);

// Guards against showing another feed's posts while a filtered fetch is in flight.
const visibleItems = computed(() =>
  selectedFeedId.value
    ? items.value.filter(({ feedId }) => feedId === selectedFeedId.value)
    : items.value,
);

const dayLabel = (date: string) => {
  const day = dayjs(date).startOf("day");
  const today = dayjs().startOf("day");

  if (day.isSame(today)) return "Today";
  if (day.isSame(today.subtract(1, "day"))) return "Yesterday";
  if (day.year() === today.year()) return day.format("dddd, MMMM D");

  return day.format("MMMM D, YYYY");
};

// Items arrive newest first, so consecutive grouping keeps the order intact.
const groupedItems = computed(() => {
  const groups: { label: string; items: RssFeedItem[] }[] = [];

  for (const item of visibleItems.value) {
    const label = dayLabel(item.pubDate);
    const last = groups.at(-1);

    if (last?.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }

  return groups;
});

const lastUpdated = (feed: RssSubscription) =>
  feed.lastFetchedAt
    ? `Updated ${dayjs(feed.lastFetchedAt).fromNow()}`
    : "Not fetched yet";

const ADD_ERRORS: Record<number, string> = {
  409: "You're already subscribed to this feed.",
  403: `You can follow up to ${FEED_LIMIT} feeds. Remove one to add another.`,
  422: "That URL couldn't be fetched or read as an RSS or Atom feed.",
};

// Posts the feed and refreshes every list it shows up in. Throws on failure.
const subscribeTo = async (url: string) => {
  const created = await $fetch<{ id: string; url: string; title: string }>(
    "/api/rss",
    { method: "POST", body: { url } },
  );

  await Promise.all([
    refreshSubscriptions(),
    refreshItems(),
    refreshSuggestions(),
  ]);

  toast.add({
    title: "Feed added",
    description: `Now following ${feedName(created)}.`,
    color: "success",
  });
};

const addErrorFor = (cause: unknown) => {
  const status = (cause as { statusCode?: number })?.statusCode;

  return (
    (status && ADD_ERRORS[status]) ||
    "Something went wrong. Check the URL and try again."
  );
};

const addFeed = async () => {
  const trimmed = feedUrl.value.trim();

  if (!trimmed || isAdding.value || isFull.value) return;

  if (!URL.canParse(trimmed)) {
    addError.value = "Enter a full URL, including https://";
    return;
  }

  addError.value = null;
  isAdding.value = true;

  try {
    await subscribeTo(trimmed);
    feedUrl.value = "";
  } catch (cause: unknown) {
    addError.value = addErrorFor(cause);
  } finally {
    isAdding.value = false;
  }
};

const addSuggestion = async (suggestion: RssSuggestion) => {
  if (addingSuggestionId.value || isFull.value) return;

  addingSuggestionId.value = suggestion.id;

  try {
    await subscribeTo(suggestion.url);
  } catch (cause: unknown) {
    toast.add({
      title: "Couldn't add feed",
      description: addErrorFor(cause),
      color: "error",
    });
  } finally {
    addingSuggestionId.value = null;
  }
};

const unsubscribe = async (feed: RssSubscription) => {
  if (removingFeedId.value) return;

  removingFeedId.value = feed.id;

  try {
    await $fetch(`/api/rss/${feed.id}`, { method: "DELETE" });

    confirmFeedId.value = null;

    await Promise.all([
      refreshSubscriptions(),
      refreshItems(),
      refreshSuggestions(),
    ]);

    toast.add({
      title: "Unsubscribed",
      description: `Removed ${feedName(feed)} from your feeds.`,
      color: "success",
    });
  } catch (cause: unknown) {
    const status = (cause as { statusCode?: number })?.statusCode;

    toast.add({
      title: status === 404 ? "Feed not found" : "Failed to unsubscribe",
      description:
        status === 404
          ? "This subscription no longer exists."
          : "Please try again in a moment.",
      color: "error",
    });
  } finally {
    removingFeedId.value = null;
  }
};
</script>

<template>
  <div class="space-y-8">
    <UPageHeader
      title="RSS Feeds"
      description="Follow the sites you read. New posts appear in the RSS tab on your home page."
    />

    <!-- Add a feed -->
    <UCard :ui="{ body: 'space-y-4' }">
      <form
        class="flex flex-col gap-3 sm:flex-row sm:items-start"
        @submit.prevent="addFeed"
      >
        <UFormField
          class="flex-1"
          name="feedUrl"
          :error="addError ?? undefined"
          :help="
            isFull
              ? `You've reached the ${FEED_LIMIT}-feed limit. Remove a feed to add another.`
              : undefined
          "
        >
          <UInput
            v-model="feedUrl"
            type="url"
            size="lg"
            class="w-full"
            icon="material-symbols:rss-feed"
            placeholder="https://example.com/feed.xml"
            aria-label="Feed URL"
            :disabled="isFull"
            @update:model-value="addError = null"
          />
        </UFormField>

        <UButton
          type="submit"
          size="lg"
          icon="material-symbols:add"
          class="justify-center"
          :loading="isAdding"
          :disabled="!feedUrl.trim() || isFull"
        >
          Add feed
        </UButton>
      </form>

      <div class="space-y-1.5">
        <div class="bg-accented h-1 overflow-hidden rounded-full">
          <div
            class="h-full rounded-full transition-[width] duration-500"
            :class="isFull ? 'bg-warning' : 'bg-inverted'"
            :style="{ width: `${usage * 100}%` }"
          />
        </div>

        <p class="text-muted flex justify-between text-[11px] tabular-nums">
          <span>{{ subscriptions.length }} of {{ FEED_LIMIT }} feeds</span>
          <span :class="{ 'text-warning': isFull }">
            {{
              isFull
                ? "Limit reached"
                : `${FEED_LIMIT - subscriptions.length} left`
            }}
          </span>
        </p>
      </div>
    </UCard>

    <!-- Subscriptions -->
    <section class="space-y-3">
      <div>
        <h2 class="text-highlighted text-base font-semibold">Your feeds</h2>
        <p class="text-muted text-sm">
          Feeds refresh automatically, at most every
          {{ limits.rss.refreshMinutes }} minutes.
        </p>
      </div>

      <div
        v-if="subscriptionsStatus === 'pending' && !subscriptions.length"
        class="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        <USkeleton v-for="i in 2" :key="i" class="h-19 rounded-lg" />
      </div>

      <div
        v-else-if="!subscriptions.length"
        class="border-default flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center"
      >
        <UIcon name="material-symbols:rss-feed" class="text-muted size-8" />
        <p class="text-highlighted text-sm font-medium">No feeds yet</p>
        <p class="text-muted max-w-sm text-sm">
          Paste the address of a blog, news site or podcast feed above to start
          following it.
        </p>
      </div>

      <ul v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <li
          v-for="feed in subscriptions"
          :key="feed.id"
          class="border-default flex items-center gap-3 rounded-lg border p-3"
          :class="{ 'opacity-50': removingFeedId === feed.id }"
        >
          <img
            :src="avatarFor(feed.url)"
            alt=""
            class="size-10 shrink-0 rounded-md"
            loading="lazy"
          />

          <div class="min-w-0 flex-1">
            <p class="text-highlighted truncate text-sm font-medium">
              {{ feedName(feed) }}
            </p>
            <p class="text-muted truncate text-xs">
              {{ hostnameOf(feed.url) }}
            </p>
            <p class="text-dimmed truncate text-[11px]">
              {{ feed.itemCount }}
              {{ feed.itemCount === 1 ? "post" : "posts" }} ·
              {{ lastUpdated(feed) }}
            </p>
          </div>

          <div class="flex shrink-0 items-center">
            <UTooltip text="Open feed">
              <UButton
                :to="safeHttpUrl(feed.url)"
                target="_blank"
                color="neutral"
                variant="ghost"
                size="sm"
                icon="material-symbols:open-in-new"
                :aria-label="`Open ${feedName(feed)} feed`"
              />
            </UTooltip>

            <UPopover
              :open="confirmFeedId === feed.id"
              @update:open="(open) => (confirmFeedId = open ? feed.id : null)"
            >
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                icon="material-symbols:delete-outline"
                class="hover:text-error"
                :aria-label="`Unsubscribe from ${feedName(feed)}`"
                :disabled="Boolean(removingFeedId)"
              />

              <template #content>
                <div class="w-64 space-y-3 p-4">
                  <div class="space-y-1">
                    <p class="text-highlighted text-sm font-medium">
                      Unsubscribe?
                    </p>
                    <p class="text-muted text-xs">
                      {{ feedName(feed) }} and its posts will be removed from
                      your home page.
                    </p>
                  </div>

                  <div class="flex justify-end gap-2">
                    <UButton
                      label="Cancel"
                      color="neutral"
                      variant="ghost"
                      size="xs"
                      @click="confirmFeedId = null"
                    />
                    <UButton
                      label="Unsubscribe"
                      color="error"
                      size="xs"
                      :loading="removingFeedId === feed.id"
                      @click="unsubscribe(feed)"
                    />
                  </div>
                </div>
              </template>
            </UPopover>
          </div>
        </li>
      </ul>
    </section>

    <!-- Suggestions -->
    <section v-if="suggestions.length" class="space-y-3">
      <div>
        <h2 class="text-highlighted text-base font-semibold">
          Popular on Kato
        </h2>
        <p class="text-muted text-sm">
          Feeds other people here follow most. Add one with a click.
        </p>
      </div>

      <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <li
          v-for="suggestion in suggestions"
          :key="suggestion.id"
          class="border-default flex items-center gap-3 rounded-lg border p-3"
        >
          <img
            :src="avatarFor(suggestion.url)"
            alt=""
            class="size-10 shrink-0 rounded-md"
            loading="lazy"
          />

          <div class="min-w-0 flex-1">
            <p class="text-highlighted truncate text-sm font-medium">
              {{ feedName(suggestion) }}
            </p>
            <p class="text-muted truncate text-xs">
              {{ hostnameOf(suggestion.url) }}
            </p>
            <p class="text-dimmed truncate text-[11px]">
              {{ suggestion.subscriberCount }} followers
            </p>
          </div>

          <UTooltip
            :text="
              isFull ? `You've reached the ${FEED_LIMIT}-feed limit` : 'Follow'
            "
          >
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="material-symbols:add"
              :aria-label="`Follow ${feedName(suggestion)}`"
              :loading="addingSuggestionId === suggestion.id"
              :disabled="isFull || Boolean(addingSuggestionId)"
              @click="addSuggestion(suggestion)"
            />
          </UTooltip>
        </li>
      </ul>
    </section>

    <!-- Latest posts -->
    <section v-if="subscriptions.length || items.length" class="space-y-3">
      <div>
        <h2 class="text-highlighted text-base font-semibold">Latest posts</h2>
        <p class="text-muted text-sm">
          {{
            selectedFeedId
              ? `The ${limits.rss.itemsPerFeed} most recent posts from this feed.`
              : `The ${limits.rss.itemsPerFeed} most recent posts across your feeds.`
          }}
        </p>
      </div>

      <div
        v-if="subscriptions.length > 1"
        class="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Filter posts by feed"
      >
        <button
          v-for="option in feedFilters"
          :key="option.id ?? 'all'"
          type="button"
          role="radio"
          :aria-checked="selectedFeedId === option.id"
          class="inline-flex max-w-48 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          :class="
            selectedFeedId === option.id
              ? 'border-inverted bg-inverted text-inverted'
              : 'border-default text-toned hover:border-accented hover:bg-elevated/50'
          "
          @click="selectedFeedId = option.id"
        >
          <img
            v-if="option.avatar"
            :src="option.avatar"
            alt=""
            class="-ml-1.5 size-4 shrink-0 rounded-md"
          />
          <span class="truncate">{{ option.label }}</span>
        </button>
      </div>

      <div v-if="itemsStatus === 'pending' && !items.length" class="space-y-2">
        <USkeleton v-for="i in 4" :key="i" class="h-16 rounded-lg" />
      </div>

      <div
        v-else-if="!visibleItems.length"
        class="border-default text-muted rounded-lg border border-dashed px-4 py-8 text-center text-sm"
      >
        {{
          selectedFeedId
            ? "This feed hasn't published anything yet."
            : "No posts yet. They'll show up here once your feeds publish something."
        }}
      </div>

      <div
        v-else
        class="space-y-6"
        :class="{ 'opacity-60': itemsStatus === 'pending' }"
      >
        <div v-for="group in groupedItems" :key="group.label" class="space-y-1">
          <h3
            class="text-muted px-3 text-xs font-medium tracking-wide uppercase"
          >
            {{ group.label }}
          </h3>

          <ul class="space-y-0.5">
            <li v-for="item in group.items" :key="item.id">
              <ULink
                :to="safeHttpUrl(item.link)"
                target="_blank"
                rel="noopener noreferrer"
                class="group hover:bg-elevated/60 flex gap-3 rounded-lg px-3 py-2.5 transition-colors"
              >
                <img
                  :src="avatarFor(item.feedUrl)"
                  alt=""
                  class="mt-0.5 size-7 shrink-0 rounded-md"
                  loading="lazy"
                />

                <div class="min-w-0 flex-1 space-y-0.5">
                  <p
                    class="text-highlighted line-clamp-1 text-sm font-medium group-hover:underline"
                  >
                    {{ item.title || "Untitled post" }}
                  </p>

                  <p
                    v-if="item.description"
                    class="text-muted line-clamp-2 text-xs leading-relaxed"
                  >
                    {{ item.description }}
                  </p>

                  <p class="text-dimmed truncate text-[11px]">
                    {{ item.feedTitle || hostnameOf(item.feedUrl) }}
                    <span aria-hidden="true">·</span>
                    <UTooltip
                      :text="dayjs(item.pubDate).format('MMM D, YYYY h:mm A')"
                    >
                      <time :datetime="item.pubDate">
                        {{ dayjs(item.pubDate).format("h:mm A") }}
                      </time>
                    </UTooltip>
                  </p>
                </div>

                <UIcon
                  name="material-symbols:arrow-outward"
                  class="text-muted mt-0.5 size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                />
              </ULink>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
