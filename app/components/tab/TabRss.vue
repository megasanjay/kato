<script setup lang="ts">
import type { RssFeedResponse } from "~/composables/useRssAutoRefresh";

interface RssFeedItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  description: string;
  feedId: string;
  feedUrl: string;
  feedTitle: string;
}

const { loggedIn } = useUserSession();
const dayjs = useDayjs();
const { data, error, refresh } =
  await useFetch<RssFeedResponse<RssFeedItem>>("/api/rss");

if (error.value) {
  console.error("Error fetching RSS feeds:", error.value);
}

useRssAutoRefresh(data, refresh);

const items = computed(() => data.value?.items ?? []);

const feedName = (item: RssFeedItem) =>
  item.feedTitle?.trim() || feedHostname(item.feedUrl);

// Null until mounted, so "Today" and "Yesterday" follow the user's clock.
const now = useNow();

const formatDate = (raw: string) => {
  const date = dayjs(raw);

  if (!now.value) return date.format("MMM D");

  const today = now.value.startOf("day");

  if (date.isSame(today, "day")) return date.format("h:mm A");
  if (date.isSame(today.subtract(1, "day"), "day")) return "Yesterday";
  if (date.year() === today.year()) return date.format("MMM D");

  return date.format("MMM D, YYYY");
};
</script>

<template>
  <div>
    <TabLoginPrompt v-if="!loggedIn" />

    <div v-else class="flex flex-col gap-3">
      <div class="border-fg/15 flex items-center gap-3 border-b pb-2">
        <p class="text-fg/70 flex-1 text-sm">Latest from your feeds</p>

        <span v-if="items.length > 0" class="text-fg/45 text-xs tabular-nums"
          >{{ items.length }} {{ items.length === 1 ? "post" : "posts" }}</span
        >

        <UTooltip text="Manage feeds">
          <NuxtLink
            to="/settings/rss"
            class="text-fg/50 hover:text-fg/80 flex cursor-pointer transition-colors"
          >
            <UIcon name="i-lucide-settings-2" class="size-4" />
          </NuxtLink>
        </UTooltip>
      </div>

      <ul v-if="items.length > 0" class="flex flex-col gap-3">
        <li v-for="item in items" :key="item.id" class="group/item">
          <a
            :href="item.link || '#'"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-start gap-3"
          >
            <div class="min-w-0 flex-1">
              <p
                class="text-fg/80 group-hover/item:text-fg/95 truncate text-sm transition-colors"
              >
                {{ item.title || "(untitled)" }}
              </p>

              <p
                class="text-fg/55 group-hover/item:text-fg/70 truncate text-xs transition-colors"
              >
                {{ feedName(item) }}
              </p>
            </div>

            <p class="text-fg/40 mt-0.5 shrink-0 text-[11px] tabular-nums">
              {{ formatDate(item.pubDate) }}
            </p>
          </a>
        </li>
      </ul>

      <p v-else class="text-fg/45 text-sm">No posts yet.</p>
    </div>
  </div>
</template>
