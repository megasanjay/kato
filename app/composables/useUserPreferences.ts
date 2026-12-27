// The signed-in user's display preferences, shared by every caller through one
// fetch key so a change in Settings shows up everywhere without a refetch.
type UserPreferences = {
  wallpaperParallax: boolean;
  seasonalEffects: boolean;
};

const PREFERENCES_KEY = "user-preferences";

const DEFAULT_PREFERENCES: UserPreferences = {
  wallpaperParallax: true,
  seasonalEffects: true,
};

export const useUserPreferences = () => {
  const { loggedIn } = useUserSession();

  const { data } = useFetch<UserPreferences>("/api/user/preferences", {
    key: PREFERENCES_KEY,
    // Signed out (or the request failed): fall back to the defaults.
    immediate: loggedIn.value,
    default: () => ({ ...DEFAULT_PREFERENCES }),
  });

  const preferences = computed<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...data.value,
  }));

  return { preferences };
};

/** Saves a preference change, applying it right away and rolling back on failure. */
export const useUpdateUserPreferences = () => {
  const toast = useToast();
  const { data } = useNuxtData<UserPreferences>(PREFERENCES_KEY);

  return async (changes: Partial<UserPreferences>) => {
    const previous = data.value;
    data.value = { ...DEFAULT_PREFERENCES, ...previous, ...changes };

    try {
      data.value = await $fetch<UserPreferences>("/api/user/preferences", {
        method: "PATCH",
        body: changes,
      });
    } catch (error) {
      data.value = previous;
      toast.add({
        title: "Couldn't save your preference",
        description:
          (error as { data?: { message?: string } }).data?.message ||
          "Please try again.",
        icon: "material-symbols:error",
        color: "error",
      });
    }
  };
};
