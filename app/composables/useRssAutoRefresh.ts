import type { Ref } from "vue";

export type RssFeedResponse<Item> = {
  items: Item[];
  feedCount: number;
  // When the user's stalest feed was last fetched. Null if one never was.
  lastFetchedAt: string | null;
};

/**
 * Asks the server to refresh the user's feeds (POST /api/rss/refresh) once the
 * stalest one is older than limits.rss.refreshMinutes, then calls `onRefreshed`
 * so the page can reload what it shows. Checks when mounted, when the tab
 * becomes visible again, and on a timer set for the next due time.
 */
export const useRssAutoRefresh = (
  feed: Ref<RssFeedResponse<unknown> | null | undefined>,
  onRefreshed: () => Promise<unknown>,
) => {
  const {
    public: { limits },
  } = useRuntimeConfig();
  const refreshMs = limits.rss.refreshMinutes * 60_000;

  const isRefreshing = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Milliseconds until a refresh is due, or null when there's nothing to refresh.
  const msUntilDue = () => {
    if (!feed.value || feed.value.feedCount === 0) return null;
    if (!feed.value.lastFetchedAt) return 0;

    const age = Date.now() - new Date(feed.value.lastFetchedAt).getTime();

    return Math.max(0, refreshMs - age);
  };

  const schedule = () => {
    clearTimeout(timer);

    const wait = msUntilDue();

    // A feed whose fetch failed keeps its old time, so retry after a full
    // interval rather than straight away.
    if (wait !== null) timer = setTimeout(check, wait || refreshMs);
  };

  const check = async () => {
    if (isRefreshing.value || document.visibilityState !== "visible") return;
    if (msUntilDue() !== 0) return schedule();

    isRefreshing.value = true;

    try {
      await $fetch("/api/rss/refresh", { method: "POST" });
      await onRefreshed();
    } catch (cause) {
      console.error("Failed to refresh RSS feeds:", cause);
    } finally {
      isRefreshing.value = false;
      schedule();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") check();
  };

  onMounted(() => {
    document.addEventListener("visibilitychange", onVisibilityChange);
    check();

    // Reloads (a feed added, a filter changed) can move the due time.
    watch(
      () => [feed.value?.feedCount, feed.value?.lastFetchedAt],
      () => check(),
    );
  });

  onBeforeUnmount(() => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  return { isRefreshing };
};
