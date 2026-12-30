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
  read: boolean;
}

const toast = useToast();
const { loggedIn } = useUserSession();
const dayjs = useDayjs();
const isMobile = useIsMobile();
const { data, error, refresh } =
  await useFetch<RssFeedResponse<RssFeedItem>>("/api/rss");

if (error.value) {
  console.error("Error fetching RSS feeds:", error.value);
}

useRssAutoRefresh(data, refresh);

const items = computed(() => data.value?.items ?? []);

// Posts marked read since the last load. useFetch data is shallow, so setting
// `item.read` would not re-render.
const readIds = ref(new Set<string>());

const isRead = (item: RssFeedItem) => item.read || readIds.value.has(item.id);

const unreadItems = computed(() =>
  items.value.filter((item) => !isRead(item) && item.link),
);

// Marks items read straight away and saves in the background. A failed save
// only shows them as unread again on the next reload.
const markRead = (toMark: RssFeedItem[]) => {
  const unread = toMark.filter((item) => !isRead(item));

  if (unread.length === 0) return;

  for (const item of unread) readIds.value.add(item.id);

  $fetch("/api/rss/read", {
    method: "POST",
    body: { ids: unread.map((item) => item.id) },
  }).catch((cause) => console.error("Failed to mark posts read:", cause));
};

const openUnread = () => {
  const opened: RssFeedItem[] = [];

  // Oldest first, so the newest post ends up in the rightmost tab.
  for (const item of [...unreadItems.value].reverse()) {
    // Without "noopener" window.open returns null when the pop-up blocker
    // stops it, so only tabs that really opened are marked read. The opener is
    // cleared by hand instead.
    const tab = window.open(item.link, "_blank");

    if (!tab) continue;

    tab.opener = null;
    opened.push(item);
  }

  const blocked = unreadItems.value.length - opened.length;

  markRead(opened);

  if (blocked > 0) {
    toast.add({
      title: `${blocked} ${blocked === 1 ? "post was" : "posts were"} blocked`,
      description:
        "Allow pop-ups for this site in your browser to open every unread post at once.",
      icon: "i-lucide-shield-alert",
      color: "neutral",
    });
  }
};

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
          >{{ unreadItems.length }} unread</span
        >

        <!-- Opening many tabs at once misbehaves in an installed PWA on phones. -->
        <UTooltip v-if="!isMobile && unreadItems.length > 0" text="Open unread">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 flex cursor-pointer transition-colors"
            @click="openUnread"
          >
            <UIcon name="i-lucide-external-link" class="size-4" />
          </button>
        </UTooltip>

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
            @click="markRead([item])"
            @auxclick.middle="markRead([item])"
          >
            <div class="min-w-0 flex-1">
              <p
                class="group-hover/item:text-fg/95 truncate text-sm transition-colors"
                :class="isRead(item) ? 'text-fg/45' : 'text-fg/75'"
              >
                {{ item.title || "(untitled)" }}
              </p>

              <p
                class="text-fg/45 group-hover/item:text-fg/70 truncate text-xs transition-colors"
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
