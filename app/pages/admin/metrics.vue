<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
  layout: "admin",
});

useSeoMeta({
  title: "Metrics | Admin",
});

type ContentKey = "todos" | "notes" | "countdowns" | "habits";

type ContentMetric = {
  key: ContentKey;
  label: string;
  total: number;
  limit: number;
  createdLastWeek: number;
  averagePerUser: number;
  usersNearLimit: number;
  usersAtLimit: number;
};

type MetricsResponse = {
  generatedAt: string;
  users: {
    total: number;
    twoFactor: number;
    newLast30Days: number;
    signupsByWeek: { weekStart: string; count: number }[];
  };
  content: ContentMetric[];
  health: {
    wallpaper: {
      hasToday: boolean;
      scheduledThrough: string | null;
      runwayDays: number;
    };
    rss: {
      subscribedFeeds: number;
      staleFeeds: number;
    };
  };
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
  data: metrics,
  error,
  status,
  refresh,
} = await useFetch<MetricsResponse>("/api/admin/metrics", {
  method: "GET",
});

if (error.value) {
  toast.add({
    title: "Unable to load metrics",
    description:
      error.value.data?.message ||
      "An error occurred while fetching admin metrics.",
    icon: "material-symbols:error",
    color: "error",
  });
}

const contentIcons: Record<ContentKey, string> = {
  todos: "i-lucide-list-checks",
  notes: "i-lucide-sticky-note",
  countdowns: "i-lucide-timer",
  habits: "i-lucide-repeat",
};

const percent = (value: number, total: number) =>
  total ? Math.round((value / total) * 100) : 0;

const signupPeak = computed(() =>
  Math.max(
    1,
    ...(metrics.value?.users.signupsByWeek ?? []).map((w) => w.count),
  ),
);

const signupsInChart = computed(() =>
  (metrics.value?.users.signupsByWeek ?? []).reduce(
    (sum, week) => sum + week.count,
    0,
  ),
);

const weekLabel = (weekStart: string) => {
  const start = dayjs(weekStart);

  return `${start.format("MMM D")} - ${start.add(6, "day").format("MMM D")}`;
};

type Health = { label: string; color: "success" | "warning" | "error" };

const rssHealth = computed<Health>(() => {
  const rss = metrics.value?.health.rss;

  if (!rss?.staleFeeds) return { label: "Healthy", color: "success" };
  if (rss.staleFeeds > rss.subscribedFeeds / 2) {
    return { label: "Mostly stale", color: "error" };
  }

  return { label: "Some stale", color: "warning" };
});

const usersAtOrNearLimit = computed(() =>
  (metrics.value?.content ?? []).reduce(
    (sum, item) => sum + item.usersAtLimit + item.usersNearLimit,
    0,
  ),
);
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
          Metrics
        </h1>

        <p class="text-muted text-sm">Usage across Kato at a glance.</p>
      </div>

      <div
        v-if="metrics"
        class="flex items-center gap-2 self-start sm:self-auto"
      >
        <span class="text-dimmed text-xs">
          Updated {{ dayjs(metrics.generatedAt).format("h:mm A") }}
        </span>

        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-lucide-refresh-cw"
          :loading="status === 'pending'"
          @click="refresh()"
        >
          Refresh
        </UButton>
      </div>
    </div>

    <div
      v-if="status === 'pending' && !metrics"
      class="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      <USkeleton v-for="n in 8" :key="n" class="h-28 w-full rounded-2xl" />
    </div>

    <div
      v-else-if="!metrics"
      class="bg-default/85 ring-default flex flex-col items-center gap-3 rounded-2xl p-12 text-center shadow-sm ring backdrop-blur-xl"
    >
      <UIcon name="material-symbols:monitoring" class="text-dimmed size-10" />

      <p class="text-muted text-sm">No metrics available.</p>
    </div>

    <template v-else>
      <!-- Users -->
      <section class="space-y-3">
        <h2 class="text-highlighted text-sm font-semibold">Users</h2>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <NuxtLink
              to="/admin/users"
              class="bg-default/85 ring-default hover:ring-accented rounded-2xl p-4 shadow-sm ring backdrop-blur-xl transition"
            >
              <p
                class="text-muted flex items-center gap-1.5 text-xs font-medium"
              >
                <UIcon name="i-lucide-users" class="size-3.5" />
                Users
              </p>

              <p
                class="text-highlighted mt-1 text-2xl font-semibold tabular-nums"
              >
                {{ metrics.users.total }}
              </p>

              <p class="text-dimmed mt-0.5 text-xs">
                +{{ metrics.users.newLast30Days }} in the last 30 days
              </p>
            </NuxtLink>

            <NuxtLink
              to="/admin/users"
              class="bg-default/85 ring-default hover:ring-accented rounded-2xl p-4 shadow-sm ring backdrop-blur-xl transition"
            >
              <p
                class="text-muted flex items-center gap-1.5 text-xs font-medium"
              >
                <UIcon name="i-lucide-shield-check" class="size-3.5" />
                2FA adoption
              </p>

              <p
                class="text-highlighted mt-1 text-2xl font-semibold tabular-nums"
              >
                {{ percent(metrics.users.twoFactor, metrics.users.total) }}%
              </p>

              <div
                class="bg-accented mt-2 flex h-1.5 overflow-hidden rounded-full"
              >
                <div
                  class="bg-success"
                  :style="{
                    width: `${percent(metrics.users.twoFactor, metrics.users.total)}%`,
                  }"
                />
              </div>

              <p class="text-dimmed mt-1.5 text-xs">
                {{ metrics.users.twoFactor }} of {{ metrics.users.total }} users
              </p>
            </NuxtLink>
          </div>

          <!-- Signups chart -->
          <div
            class="bg-default/85 ring-default flex flex-col rounded-2xl p-4 shadow-sm ring backdrop-blur-xl lg:col-span-2"
          >
            <div class="flex items-baseline justify-between gap-2">
              <p
                class="text-muted flex items-center gap-1.5 text-xs font-medium"
              >
                <UIcon name="i-lucide-user-plus" class="size-3.5" />
                Signups per week
              </p>

              <p class="text-dimmed text-xs">
                {{ signupsInChart }} in
                {{ metrics.users.signupsByWeek.length }} weeks
              </p>
            </div>

            <div class="mt-auto flex h-36 gap-1.5 pt-4">
              <UTooltip
                v-for="week in metrics.users.signupsByWeek"
                :key="week.weekStart"
                :text="`${weekLabel(week.weekStart)}: ${week.count} signup${week.count === 1 ? '' : 's'}`"
              >
                <div class="flex h-full flex-1 flex-col justify-end">
                  <div
                    class="rounded-t-md transition-colors"
                    :class="
                      week.count
                        ? 'bg-primary/80 hover:bg-primary'
                        : 'bg-accented'
                    "
                    :style="{
                      height: week.count
                        ? `${Math.max(6, (week.count / signupPeak) * 100)}%`
                        : '3px',
                    }"
                  />
                </div>
              </UTooltip>
            </div>

            <div class="text-dimmed mt-2 flex justify-between text-xs">
              <span>
                {{
                  dayjs(metrics.users.signupsByWeek[0]?.weekStart).format(
                    "MMM D",
                  )
                }}
              </span>

              <span>This week</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Content -->
      <section class="space-y-3">
        <div class="flex items-baseline justify-between gap-2">
          <h2 class="text-highlighted text-sm font-semibold">Content</h2>

          <NuxtLink
            v-if="usersAtOrNearLimit"
            to="/admin/users"
            class="text-warning flex items-center gap-1 text-xs hover:underline"
          >
            <UIcon name="i-lucide-triangle-alert" class="size-3" />
            {{ usersAtOrNearLimit }} limit warning{{
              usersAtOrNearLimit === 1 ? "" : "s"
            }}
          </NuxtLink>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div
            v-for="item in metrics.content"
            :key="item.key"
            class="bg-default/85 ring-default flex flex-col gap-3 rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
          >
            <div>
              <p
                class="text-muted flex items-center gap-1.5 text-xs font-medium"
              >
                <UIcon :name="contentIcons[item.key]" class="size-3.5" />
                {{ item.label }}
              </p>

              <p
                class="text-highlighted mt-1 text-2xl font-semibold tabular-nums"
              >
                {{ item.total.toLocaleString() }}
              </p>
            </div>

            <dl
              class="border-default divide-default mt-auto divide-y border-t text-xs"
            >
              <div class="flex justify-between py-1.5">
                <dt class="text-muted">
                  {{ item.key === "habits" ? "Check-ins" : "Created" }} last 7
                  days
                </dt>

                <dd class="text-toned tabular-nums">
                  {{ item.createdLastWeek }}
                </dd>
              </div>

              <div class="flex justify-between py-1.5">
                <dt class="text-muted">Average per user</dt>

                <dd class="text-toned tabular-nums">
                  {{ item.averagePerUser }}
                  <span class="text-dimmed">/ {{ item.limit }}</span>
                </dd>
              </div>

              <div class="flex justify-between py-1.5">
                <dt class="text-muted">Users near / at limit</dt>

                <dd class="tabular-nums">
                  <span
                    :class="item.usersNearLimit ? 'text-warning' : 'text-toned'"
                  >
                    {{ item.usersNearLimit }}
                  </span>
                  <span class="text-dimmed"> / </span>
                  <span
                    :class="item.usersAtLimit ? 'text-error' : 'text-toned'"
                  >
                    {{ item.usersAtLimit }}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <!-- Health -->
      <section class="space-y-3">
        <h2 class="text-highlighted text-sm font-semibold">Health</h2>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NuxtLink
            to="/admin/wallpaper"
            class="group bg-default/85 ring-default hover:ring-accented flex items-center gap-4 rounded-2xl p-4 shadow-sm ring backdrop-blur-xl transition"
          >
            <div
              class="bg-elevated text-muted flex size-10 shrink-0 items-center justify-center rounded-xl"
            >
              <UIcon name="material-symbols:image" class="size-5" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <p class="text-highlighted text-sm font-semibold">Wallpapers</p>
              </div>

              <p class="text-muted mt-0.5 text-xs">
                <template v-if="metrics.health.wallpaper.scheduledThrough">
                  Scheduled through
                  {{
                    dayjs(metrics.health.wallpaper.scheduledThrough).format(
                      "MMM D",
                    )
                  }}
                  ({{ metrics.health.wallpaper.runwayDays }} days ahead)
                </template>
                <template v-else>Nothing scheduled</template>
              </p>
            </div>

            <UIcon
              name="i-lucide-chevron-right"
              class="text-dimmed size-4 transition group-hover:translate-x-0.5"
            />
          </NuxtLink>

          <NuxtLink
            to="/admin/rss"
            class="group bg-default/85 ring-default hover:ring-accented flex items-center gap-4 rounded-2xl p-4 shadow-sm ring backdrop-blur-xl transition"
          >
            <div
              class="bg-elevated text-muted flex size-10 shrink-0 items-center justify-center rounded-xl"
            >
              <UIcon name="material-symbols:rss-feed" class="size-5" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <p class="text-highlighted text-sm font-semibold">RSS</p>

                <UBadge
                  :label="rssHealth.label"
                  :color="rssHealth.color"
                  variant="subtle"
                  size="sm"
                />
              </div>

              <p class="text-muted mt-0.5 text-xs">
                {{ metrics.health.rss.staleFeeds }} of
                {{ metrics.health.rss.subscribedFeeds }} subscribed feeds stale
              </p>
            </div>

            <UIcon
              name="i-lucide-chevron-right"
              class="text-dimmed size-4 transition group-hover:translate-x-0.5"
            />
          </NuxtLink>
        </div>
      </section>
    </template>
  </div>
</template>
