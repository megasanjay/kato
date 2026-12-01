<script setup lang="ts">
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
const toast = useToast();
const dayjs = useDayjs();
const config = useRuntimeConfig();
const limits = config.public.limits;

const FEED_LIMIT = limits.rss.userFeedLimit;

const { data, error, refresh } = await useFetch<RssFeedItem[]>("/api/rss");

if (error.value) {
  console.error("Error fetching RSS feeds:", error.value);
}

const items = computed(() => data.value ?? []);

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

// ---- Add feed modal ----

const isModalOpen = ref(false);
const isAdding = ref(false);
const feedUrl = ref("");
const addError = ref<string | null>(null);

const openModal = () => {
  feedUrl.value = "";
  addError.value = null;
  isModalOpen.value = true;
};

const ADD_ERRORS: Record<number, string> = {
  409: "You're already subscribed to this feed.",
  403: `You can follow up to ${FEED_LIMIT} feeds. Remove one in settings to add another.`,
  422: "That URL couldn't be fetched or read as an RSS or Atom feed.",
};

const addFeed = async () => {
  const trimmed = feedUrl.value.trim();

  if (!trimmed || isAdding.value) return;

  if (!URL.canParse(trimmed)) {
    addError.value = "Enter a full URL, including https://";
    return;
  }

  addError.value = null;
  isAdding.value = true;

  try {
    const created = await $fetch<{ id: string; url: string; title: string }>(
      "/api/rss",
      { method: "POST", body: { url: trimmed } },
    );

    await refresh();

    isModalOpen.value = false;

    toast.add({
      title: "Feed added",
      description: `Now following ${created.title?.trim() || feedHostname(created.url)}.`,
      color: "success",
    });
  } catch (cause: unknown) {
    const status = (cause as { statusCode?: number })?.statusCode;

    addError.value =
      (status && ADD_ERRORS[status]) ||
      "Something went wrong. Check the URL and try again.";

    console.error("Failed to add RSS feed:", cause);
  } finally {
    isAdding.value = false;
  }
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

        <UTooltip text="Add a feed">
          <button
            type="button"
            class="text-fg/50 hover:text-fg/80 cursor-pointer transition-colors"
            @click="openModal"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
          </button>
        </UTooltip>
      </div>

      <UModal v-model:open="isModalOpen">
        <template #header="{ close }">
          <TabModalHeader
            icon="i-lucide-rss"
            title="Add RSS feed"
            description="Follow a blog, news site or podcast."
            @close="close"
          />
        </template>

        <template #body>
          <form class="space-y-4" @submit.prevent="addFeed">
            <UFormField
              label="Feed URL"
              name="feedUrl"
              :error="addError ?? undefined"
            >
              <UInput
                v-model="feedUrl"
                type="url"
                size="lg"
                icon="i-lucide-link"
                placeholder="https://example.com/feed.xml"
                class="w-full"
                autofocus
                @update:model-value="addError = null"
              />
            </UFormField>

            <div
              class="bg-elevated/50 ring-default flex gap-3 rounded-lg p-3 ring"
            >
              <UIcon
                name="i-lucide-lightbulb"
                class="text-muted mt-0.5 size-4 shrink-0"
              />
              <p class="text-muted text-xs leading-relaxed">
                Most sites publish a feed at an address like
                <code class="text-toned">/feed</code>,
                <code class="text-toned">/rss.xml</code> or
                <code class="text-toned">/atom.xml</code>. Look for an RSS icon
                in the site's footer if you can't find one.
              </p>
            </div>
          </form>
        </template>

        <template #footer>
          <div class="flex w-full items-center justify-between gap-3">
            <UButton
              label="Manage feeds"
              icon="i-lucide-settings-2"
              to="/settings/rss"
              color="neutral"
              variant="ghost"
            />

            <UButton
              label="Add feed"
              icon="i-lucide-plus"
              color="neutral"
              variant="solid"
              :loading="isAdding"
              :disabled="isAdding || !feedUrl.trim()"
              @click="addFeed"
            />
          </div>
        </template>
      </UModal>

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

      <p v-else class="text-fg/45 text-sm">
        No posts yet. Add a feed to start following a site!
      </p>
    </div>
  </div>
</template>
