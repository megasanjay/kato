<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
  layout: "admin",
});

useSeoMeta({
  title: "Users | Admin",
});

type ItemLimit = {
  current: number;
  max: number;
};

type LimitKey = "todos" | "notes" | "countdowns";

type AdminUser = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  admin: boolean;
  createdAt: string;
  updatedAt: string;
  twoFactor: {
    enabled: boolean;
    setupPending: boolean;
    failedAttempts: number;
    lockedUntil: string | null;
  };
  preferences: {
    currentTab: string | null;
    wallpaperParallax: boolean;
  };
  counts: {
    habits: number;
    rssFeeds: number;
  };
  limits: Record<LimitKey, ItemLimit>;
};

type UserFilter = "all" | "2fa" | "no2fa" | "nearLimit";

const dayjs = useDayjs();
const toast = useToast();
const { user } = useUserSession();

watchEffect(() => {
  if (import.meta.client && user.value && !user.value.admin) {
    navigateTo("/");
  }
});

const {
  data: users,
  error,
  status,
} = await useFetch<AdminUser[]>("/api/admin/users", {
  method: "GET",
});

if (error.value) {
  toast.add({
    title: "Unable to load users",
    description:
      error.value.data?.message ||
      "An error occurred while fetching user monitoring data.",
    icon: "material-symbols:error",
    color: "error",
  });
}

const ultrawide = useState("admin-ultrawide", () => false);
const search = ref("");
const filter = ref<UserFilter>("all");
const selectedId = ref<string | null>(null);

const limitKeys: { key: LimitKey; label: string; icon: string }[] = [
  { key: "todos", label: "Todos", icon: "i-lucide-list-checks" },
  { key: "notes", label: "Notes", icon: "i-lucide-sticky-note" },
  { key: "countdowns", label: "Countdowns", icon: "i-lucide-timer" },
];

const fullName = (item: AdminUser) =>
  [item.firstName, item.lastName].filter(Boolean).join(" ");

const displayName = (item: AdminUser) => fullName(item) || item.username;

const initials = (item: AdminUser) => {
  const name = fullName(item) || item.username;
  const parts = name.trim().split(/\s+/);

  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
};

const formatDate = (value: string) => dayjs(value).format("MMM D, YYYY");

const formatDateTime = (value: string) =>
  dayjs(value).format("MMM D, YYYY h:mm A");

const relative = (value: string) => dayjs(value).fromNow();

const usagePercent = (limit: ItemLimit) =>
  limit.max ? Math.min(100, Math.round((limit.current / limit.max) * 100)) : 0;

const usageColor = (limit: ItemLimit) => {
  const value = usagePercent(limit);

  if (value >= 100) return "error" as const;
  if (value >= 90) return "warning" as const;

  return "primary" as const;
};

const usageBarClass = (limit: ItemLimit) => {
  const color = usageColor(limit);

  if (color === "error") return "bg-error";
  if (color === "warning") return "bg-warning";

  return "bg-primary";
};

const usageTextClass = (limit: ItemLimit) => {
  const color = usageColor(limit);

  if (color === "error") return "text-error";
  if (color === "warning") return "text-warning";

  return "text-toned";
};

const isNearLimit = (item: AdminUser) =>
  limitKeys.some(({ key }) => usagePercent(item.limits[key]) >= 90);

const highestUsage = (item: AdminUser) =>
  Math.max(...limitKeys.map(({ key }) => usagePercent(item.limits[key])));

type TwoFactorColor = "success" | "warning" | "error" | "neutral";

type TwoFactorState = {
  label: string;
  color: TwoFactorColor;
  icon: string;
  description: string;
};

// Spelled out so Tailwind picks the classes up.
const twoFactorPanelClass: Record<TwoFactorColor, string> = {
  success: "bg-success/10",
  warning: "bg-warning/10",
  error: "bg-error/10",
  neutral: "bg-elevated",
};

const twoFactorIconClass: Record<TwoFactorColor, string> = {
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
  neutral: "text-muted",
};

const twoFactorState = (item: AdminUser): TwoFactorState => {
  if (item.twoFactor.lockedUntil) {
    return {
      label: "Locked",
      color: "error",
      icon: "i-lucide-lock",
      description: `Too many failed codes. Locked until ${formatDateTime(item.twoFactor.lockedUntil)}.`,
    };
  }

  if (item.twoFactor.enabled) {
    return {
      label: "2FA on",
      color: "success",
      icon: "i-lucide-shield-check",
      description:
        "Password changes and resets require a code from an authenticator app. Logging in doesn't.",
    };
  }

  if (item.twoFactor.setupPending) {
    return {
      label: "Setup pending",
      color: "warning",
      icon: "i-lucide-shield-ellipsis",
      description:
        "Started setting up 2FA but never confirmed a code. Not active yet.",
    };
  }

  return {
    label: "2FA off",
    color: "neutral",
    icon: "i-lucide-shield-off",
    description: "Sign-in uses only a password.",
  };
};

const stats = computed(() => {
  const list = users.value ?? [];
  const twoFactor = list.filter((item) => item.twoFactor.enabled).length;
  const thirtyDaysAgo = dayjs().subtract(30, "day");

  return {
    total: list.length,
    twoFactor,
    noTwoFactor: list.length - twoFactor,
    admins: list.filter((item) => item.admin).length,
    newThisMonth: list.filter((item) =>
      dayjs(item.createdAt).isAfter(thirtyDaysAgo),
    ).length,
    nearLimit: list.filter(isNearLimit).length,
  };
});

const filterItems = computed(() => [
  { label: "All", value: "all", badge: stats.value.total },
  { label: "2FA on", value: "2fa", badge: stats.value.twoFactor },
  { label: "2FA off", value: "no2fa", badge: stats.value.noTwoFactor },
  { label: "Near limit", value: "nearLimit", badge: stats.value.nearLimit },
]);

const filteredUsers = computed(() => {
  const query = search.value.trim().toLowerCase();

  return (users.value ?? []).filter((item) => {
    if (filter.value === "2fa" && !item.twoFactor.enabled) return false;
    if (filter.value === "no2fa" && item.twoFactor.enabled) return false;
    if (filter.value === "nearLimit" && !isNearLimit(item)) return false;

    if (!query) return true;

    return (
      item.username.toLowerCase().includes(query) ||
      fullName(item).toLowerCase().includes(query)
    );
  });
});

const selectedUser = computed(() =>
  users.value?.find((item) => item.id === selectedId.value),
);

const detailsOpen = computed({
  get: () => !!selectedUser.value,
  set: (value: boolean) => {
    if (!value) {
      selectedId.value = null;
    }
  },
});

const tabLabel = (value: string | null) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : "Default";
</script>

<template>
  <div class="w-full space-y-8">
    <!-- Header -->
    <div class="space-y-1">
      <h1
        class="text-highlighted font-display text-3xl font-semibold tracking-tight"
      >
        Users
      </h1>

      <p class="text-muted text-sm">
        Everyone with a Kato account, their security, and how close they are to
        their limits.
      </p>
    </div>

    <div
      v-if="status === 'pending' && !users?.length"
      class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      <USkeleton v-for="n in 6" :key="n" class="h-36 w-full rounded-2xl" />
    </div>

    <div
      v-else-if="!users?.length"
      class="bg-default/85 ring-default flex flex-col items-center gap-3 rounded-2xl p-12 text-center shadow-sm ring backdrop-blur-xl"
    >
      <UIcon
        name="material-symbols:group-outline"
        class="text-dimmed size-10"
      />

      <p class="text-muted text-sm">No users found.</p>
    </div>

    <template v-else>
      <!-- Stats -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-users" class="size-3.5" />
            Users
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.total }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-shield-check" class="size-3.5" />
            2FA enabled
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.twoFactor }}
            <span class="text-dimmed text-base font-normal">
              / {{ stats.total }}
            </span>
          </p>

          <div
            v-if="stats.total"
            class="bg-accented mt-2 flex h-1.5 overflow-hidden rounded-full"
          >
            <div
              class="bg-success"
              :style="{ width: `${(stats.twoFactor / stats.total) * 100}%` }"
            />
          </div>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-user-plus" class="size-3.5" />
            Joined last 30 days
          </p>

          <p class="text-highlighted mt-1 text-2xl font-semibold tabular-nums">
            {{ stats.newThisMonth }}
          </p>
        </div>

        <div
          class="bg-default/85 ring-default rounded-2xl p-4 shadow-sm ring backdrop-blur-xl"
        >
          <p class="text-muted flex items-center gap-1.5 text-xs font-medium">
            <UIcon name="i-lucide-gauge" class="size-3.5" />
            Near a limit
          </p>

          <p
            class="mt-1 text-2xl font-semibold tabular-nums"
            :class="stats.nearLimit ? 'text-warning' : 'text-highlighted'"
          >
            {{ stats.nearLimit }}
          </p>
        </div>
      </div>

      <!-- Directory -->
      <section class="space-y-4">
        <div
          class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Search by name or username"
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
          v-if="!filteredUsers.length"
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
            v-for="item in filteredUsers"
            :key="item.id"
            type="button"
            class="group bg-default/90 ring-default hover:ring-accented flex cursor-pointer flex-col gap-4 rounded-2xl p-4 text-left shadow-sm ring backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-lg"
            :class="selectedId === item.id && 'ring-primary hover:ring-primary'"
            @click="selectedId = item.id"
          >
            <div class="flex items-start gap-3">
              <UAvatar :text="initials(item)" size="lg" />

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <p class="text-highlighted truncate text-sm font-semibold">
                    {{ displayName(item) }}
                  </p>

                  <UBadge
                    v-if="item.admin"
                    label="Admin"
                    color="primary"
                    variant="subtle"
                    size="sm"
                  />
                </div>

                <p class="text-muted truncate text-xs">@{{ item.username }}</p>
              </div>

              <UTooltip :text="twoFactorState(item).description">
                <UBadge
                  :label="twoFactorState(item).label"
                  :icon="twoFactorState(item).icon"
                  :color="twoFactorState(item).color"
                  variant="subtle"
                  size="sm"
                  class="shrink-0"
                />
              </UTooltip>
            </div>

            <div class="grid grid-cols-3 gap-3">
              <div v-for="limit in limitKeys" :key="limit.key" class="min-w-0">
                <div
                  class="text-muted flex items-baseline justify-between gap-1 text-xs"
                >
                  <span class="truncate">{{ limit.label }}</span>

                  <span
                    class="tabular-nums"
                    :class="usageTextClass(item.limits[limit.key])"
                  >
                    {{ item.limits[limit.key].current }}
                  </span>
                </div>

                <div class="bg-accented mt-1 h-1 overflow-hidden rounded-full">
                  <div
                    class="h-full rounded-full"
                    :class="usageBarClass(item.limits[limit.key])"
                    :style="{
                      width: `${usagePercent(item.limits[limit.key])}%`,
                    }"
                  />
                </div>
              </div>
            </div>

            <div
              class="border-default text-dimmed flex items-center justify-between gap-2 border-t pt-3 text-xs"
            >
              <span>Joined {{ formatDate(item.createdAt) }}</span>

              <span
                v-if="highestUsage(item) >= 90"
                class="text-warning flex items-center gap-1"
              >
                <UIcon name="i-lucide-triangle-alert" class="size-3" />
                {{ highestUsage(item) }}% used
              </span>

              <UIcon
                v-else
                name="i-lucide-chevron-right"
                class="size-4 transition group-hover:translate-x-0.5"
              />
            </div>
          </button>
        </div>
      </section>
    </template>

    <USlideover
      v-model:open="detailsOpen"
      :title="selectedUser ? displayName(selectedUser) : ''"
      :description="selectedUser ? `@${selectedUser.username}` : ''"
      :ui="{ content: 'max-w-md' }"
    >
      <template #header>
        <div v-if="selectedUser" class="flex w-full items-center gap-3">
          <UAvatar :text="initials(selectedUser)" size="xl" />

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <h2 class="text-highlighted truncate text-base font-semibold">
                {{ displayName(selectedUser) }}
              </h2>

              <UBadge
                v-if="selectedUser.admin"
                label="Admin"
                color="primary"
                variant="subtle"
                size="sm"
              />
            </div>

            <p class="text-muted truncate text-sm">
              @{{ selectedUser.username }}
            </p>
          </div>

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
        <div v-if="selectedUser" class="space-y-6">
          <!-- Security -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Security
            </h3>

            <div
              class="ring-default flex items-start gap-3 rounded-xl p-3 ring"
              :class="twoFactorPanelClass[twoFactorState(selectedUser).color]"
            >
              <UIcon
                :name="twoFactorState(selectedUser).icon"
                class="mt-0.5 size-5 shrink-0"
                :class="twoFactorIconClass[twoFactorState(selectedUser).color]"
              />

              <div class="min-w-0">
                <p class="text-highlighted text-sm font-medium">
                  Two-factor authentication
                  {{ selectedUser.twoFactor.enabled ? "enabled" : "disabled" }}
                </p>

                <p class="text-muted mt-0.5 text-xs">
                  {{ twoFactorState(selectedUser).description }}
                </p>
              </div>
            </div>

            <dl class="divide-default divide-y text-sm">
              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Status</dt>

                <dd>
                  <UBadge
                    :label="twoFactorState(selectedUser).label"
                    :color="twoFactorState(selectedUser).color"
                    variant="subtle"
                    size="sm"
                  />
                </dd>
              </div>

              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Failed code attempts</dt>

                <dd
                  class="tabular-nums"
                  :class="
                    selectedUser.twoFactor.failedAttempts
                      ? 'text-warning'
                      : 'text-highlighted'
                  "
                >
                  {{ selectedUser.twoFactor.failedAttempts }}
                </dd>
              </div>

              <div
                v-if="selectedUser.twoFactor.lockedUntil"
                class="flex items-center justify-between py-2"
              >
                <dt class="text-muted">Locked until</dt>

                <dd class="text-error">
                  {{ formatDateTime(selectedUser.twoFactor.lockedUntil) }}
                </dd>
              </div>

              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Role</dt>

                <dd class="text-highlighted">
                  {{ selectedUser.admin ? "Admin" : "Member" }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- Usage -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Usage
            </h3>

            <div class="space-y-4">
              <div v-for="limit in limitKeys" :key="limit.key">
                <div class="flex items-center justify-between text-sm">
                  <span class="text-highlighted flex items-center gap-2">
                    <UIcon :name="limit.icon" class="text-muted size-4" />
                    {{ limit.label }}
                  </span>

                  <span class="text-muted tabular-nums">
                    {{ selectedUser.limits[limit.key].current }}
                    <span class="text-dimmed">
                      / {{ selectedUser.limits[limit.key].max }}
                    </span>
                  </span>
                </div>

                <UProgress
                  :model-value="usagePercent(selectedUser.limits[limit.key])"
                  :color="usageColor(selectedUser.limits[limit.key])"
                  size="sm"
                  class="mt-2"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 pt-1">
              <div class="bg-elevated/60 rounded-xl p-3">
                <p
                  class="text-muted flex items-center gap-1.5 text-xs font-medium"
                >
                  <UIcon name="i-lucide-repeat" class="size-3.5" />
                  Habits
                </p>

                <p
                  class="text-highlighted mt-1 text-lg font-semibold tabular-nums"
                >
                  {{ selectedUser.counts.habits }}
                </p>
              </div>

              <div class="bg-elevated/60 rounded-xl p-3">
                <p
                  class="text-muted flex items-center gap-1.5 text-xs font-medium"
                >
                  <UIcon name="i-lucide-rss" class="size-3.5" />
                  RSS feeds
                </p>

                <p
                  class="text-highlighted mt-1 text-lg font-semibold tabular-nums"
                >
                  {{ selectedUser.counts.rssFeeds }}
                </p>
              </div>
            </div>
          </section>

          <!-- Preferences -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Preferences
            </h3>

            <dl class="divide-default divide-y text-sm">
              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Current tab</dt>

                <dd class="text-highlighted">
                  {{ tabLabel(selectedUser.preferences.currentTab) }}
                </dd>
              </div>

              <div class="flex items-center justify-between py-2">
                <dt class="text-muted">Wallpaper parallax</dt>

                <dd class="text-highlighted">
                  {{
                    selectedUser.preferences.wallpaperParallax ? "On" : "Off"
                  }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- Account -->
          <section class="space-y-3">
            <h3
              class="text-toned text-xs font-semibold tracking-wider uppercase"
            >
              Account
            </h3>

            <dl class="divide-default divide-y text-sm">
              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">Joined</dt>

                <dd class="text-highlighted text-right">
                  {{ formatDate(selectedUser.createdAt) }}
                  <span class="text-dimmed block text-xs">
                    {{ relative(selectedUser.createdAt) }}
                  </span>
                </dd>
              </div>

              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">Profile updated</dt>

                <dd class="text-highlighted text-right">
                  {{ formatDate(selectedUser.updatedAt) }}
                  <span class="text-dimmed block text-xs">
                    {{ relative(selectedUser.updatedAt) }}
                  </span>
                </dd>
              </div>

              <div class="flex items-center justify-between gap-4 py-2">
                <dt class="text-muted">User ID</dt>

                <dd class="text-muted truncate font-mono text-xs">
                  {{ selectedUser.id }}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </template>
    </USlideover>
  </div>
</template>
