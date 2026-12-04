// Today's wallpaper display settings, plus helpers that keep Kato's color mode
// in sync with the wallpaper while still letting people override it for the day.
import type { WallpaperColorMode } from "#shared/utils/wallpaperColorMode";
import type { WallpaperOrientation } from "#shared/utils/wallpaperOrientation";

/**
 * Stores a manual override as "YYYY-MM-DD:light|dark"; it expires with the day's wallpaper.
 */
export const COLOR_MODE_OVERRIDE_KEY = "kato-color-mode-override";

// Must match @nuxtjs/color-mode's storageKey (the module default).
const COLOR_MODE_STORAGE_KEY = "nuxt-color-mode";

const useToday = () => useDayjs()().format("YYYY-MM-DD");

/** Phones (the mobile layout) get the portrait wallpaper, everything else landscape. */
export const useWallpaperOrientation = () => {
  const isMobile = useIsMobile();

  return computed<WallpaperOrientation>(() =>
    isMobile.value ? "portrait" : "landscape",
  );
};

/** Display settings (color mode) for today's wallpaper, shared via a fixed fetch key. */
export const useWallpaperAppearance = () => {
  const today = useToday();
  const orientation = useWallpaperOrientation();

  return useFetch(`/api/wallpaper/${today}/appearance`, {
    key: `wallpaper-appearance-${today}`,
    query: { orientation },
  });
};

export const useWallpaperColorMode = () => {
  const colorMode = useColorMode();
  const today = useToday();

  /** Today's manual override, if the person toggled the mode today. */
  const readOverride = (): WallpaperColorMode | null => {
    try {
      const [date, mode] = (
        localStorage.getItem(COLOR_MODE_OVERRIDE_KEY) ?? ""
      ).split(":");

      return date === today && (mode === "light" || mode === "dark")
        ? mode
        : null;
    } catch {
      return null;
    }
  };

  /** Flips the color mode and remembers the choice until the wallpaper changes. */
  const toggle = () => {
    const next = colorMode.value === "dark" ? "light" : "dark";
    colorMode.preference = next;

    try {
      localStorage.setItem(COLOR_MODE_OVERRIDE_KEY, `${today}:${next}`);
    } catch {
      // Storage unavailable (private mode etc.) - the toggle still applies for this visit.
    }
  };

  /**
   * Inline script rendered before @nuxtjs/color-mode's own head script, so the
   * first paint already uses the wallpaper's mode (or today's override).
   */
  const bootstrapScript = (wallpaperMode: WallpaperColorMode) =>
    `(function(){try{var k=${JSON.stringify(COLOR_MODE_OVERRIDE_KEY)},d=${JSON.stringify(today)},m=${JSON.stringify(wallpaperMode)},o=(localStorage.getItem(k)||"").split(":");if(o[0]===d&&(o[1]==="light"||o[1]==="dark")){m=o[1]}else{localStorage.removeItem(k)}localStorage.setItem(${JSON.stringify(COLOR_MODE_STORAGE_KEY)},m)}catch(e){}})();`;

  return { colorMode, readOverride, toggle, bootstrapScript };
};
