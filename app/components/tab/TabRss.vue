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
const config = useRuntimeConfig();
const limits = config.public.limits;

const { data, error } = await useFetch<RssFeedItem[]>("/api/rss");

const items = ref<RssFeedItem[]>(data.value ?? []);

if (error.value) {
  console.error("Error fetching RSS feeds:", error.value);
}

const isModalOpen = ref(false);
const isAdding = ref(false);
const feedUrl = ref("");

const openModal = () => {
  feedUrl.value = "";
  isModalOpen.value = true;
};

const closeModal = () => {
  isModalOpen.value = false;
  feedUrl.value = "";
};

const feedHostname = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

const formatDate = (raw: string) => {
  const d = new Date(raw);

  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const addFeed = async () => {
  const trimmed = feedUrl.value.trim();

  if (!trimmed) return;

  isAdding.value = true;

  try {
    const created = await $fetch<{
      id: string;
      url: string;
      title: string;
      items: Omit<RssFeedItem, "feedId" | "feedUrl" | "feedTitle">[];
    }>("/api/rss", {
      method: "POST",
      body: { url: trimmed },
    });

    const createdItems: RssFeedItem[] = created.items.map((item) => ({
      ...item,
      feedId: created.id,
      feedUrl: created.url,
      feedTitle: created.title,
    }));

    items.value = [...createdItems, ...items.value]
      .sort(
        (a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime(),
      )
      .slice(0, limits.rss.itemsPerFeed);

    closeModal();
  } catch (cause: unknown) {
    const status = (cause as { statusCode?: number })?.statusCode;

    toast.add({
      title:
        status === 409
          ? "Already subscribed"
          : status === 403
            ? "Feed limit reached"
            : status === 422
              ? "Could not fetch feed"
              : "Failed to add feed",
      description:
        status === 409
          ? "You've already added this feed."
          : status === 403
            ? `You can subscribe to up to ${limits.rss.userFeedLimit} feeds per account.`
            : status === 422
              ? "The URL could not be fetched. Check that it points to a valid RSS or Atom feed."
              : "Please check the URL and try again.",
      color: "error",
    });

    console.error("Failed to add RSS feed:", cause);
  } finally {
    isAdding.value = false;
  }
};
</script>

<template>
  <div>
    <p v-if="!loggedIn" class="text-fg/60 text-sm leading-relaxed">
      This feature is only available to logged-in users. <br />
      Please
      <NuxtLink
        to="/login"
        class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
        >log in</NuxtLink
      >
      or
      <NuxtLink
        to="/signup"
        class="text-fg/85 hover:text-fg underline underline-offset-2 transition-colors"
        >sign up</NuxtLink
      >
      for access to this feature!
    </p>

    <div v-else class="flex flex-col gap-3">
      <div
        class="border-fg/15 flex items-center justify-between gap-3 border-b pb-2"
      >
        <p class="text-fg/45 text-sm">Latest from your RSS feeds...</p>

        <button
          type="button"
          class="text-fg/50 hover:text-fg/80 cursor-pointer transition-colors"
          @click="openModal"
        >
          <UIcon name="i-lucide-plus" class="size-4" />
        </button>
      </div>

      <UModal v-model:open="isModalOpen" title="Add RSS feed">
        <template #body>
          <div class="space-y-1.5">
            <label class="text-toned text-xs font-medium"> Feed URL </label>

            <input
              v-model="feedUrl"
              type="url"
              placeholder="https://example.com/feed.xml"
              class="bg-default text-highlighted placeholder:text-dimmed ring-default focus:ring-inverted/20 w-full rounded-lg px-3 py-2 text-sm ring transition outline-none focus:ring-2"
              @keydown.enter="addFeed"
            />
          </div>
        </template>

        <template #footer>
          <div class="flex w-full items-center justify-between gap-3">
            <button
              type="button"
              class="text-toned hover:bg-elevated hover:text-highlighted rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
              @click="closeModal"
            >
              Cancel
            </button>

            <button
              type="button"
              class="bg-inverted text-inverted hover:bg-inverted/80 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="isAdding || !feedUrl.trim()"
              @click="addFeed"
            >
              {{ isAdding ? "Adding..." : "Add feed" }}
            </button>
          </div>
        </template>
      </UModal>

      <p v-if="items.length === 0" class="text-fg/40 text-sm">
        No items found yet. Press + to subscribe to a feed.
      </p>

      <ul v-else class="flex flex-col gap-3">
        <li v-for="item in items" :key="item.id" class="group/item list-none">
          <a
            :href="item.link || '#'"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-baseline justify-between gap-3"
          >
            <div class="min-w-0">
              <p
                class="text-fg/85 group-hover/item:text-fg/85 truncate text-sm transition-colors"
              >
                {{ item.title || "(untitled)" }}
              </p>

              <p class="text-fg/60 truncate text-xs">
                {{ item.feedTitle || feedHostname(item.feedUrl) }}
              </p>
            </div>

            <p class="text-fg/40 shrink-0 text-[11px]">
              {{ formatDate(item.pubDate) }}
            </p>
          </a>
        </li>
      </ul>
    </div>
  </div>
</template>
