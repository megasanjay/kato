import { useMediaQuery } from "@vueuse/core";

// Phone-sized screens get a reduced home page (see MainMobileHome).
// Kept below Tailwind's `md` breakpoint so tablets get the desktop layout.
const MOBILE_QUERY = "(max-width: 767.98px)";

/**
 * Whether to show the phone layout. The server has no screen to measure, so it
 * guesses from the request headers so the first render already matches on most
 * phones. After hydration the real viewport width takes over and keeps tracking
 * resizes and rotation.
 */
export const useIsMobile = () => {
  const isMobile = useState("is-mobile", () => {
    if (!import.meta.server) {
      return false;
    }

    const headers = useRequestHeaders(["user-agent", "sec-ch-ua-mobile"]);

    if (headers["sec-ch-ua-mobile"] === "?1") {
      return true;
    }

    return /Mobi|iPhone|iPod/i.test(headers["user-agent"] ?? "");
  });

  const matches = useMediaQuery(MOBILE_QUERY);

  // Wait for hydration so the client's first render matches the server's.
  const hydrated = ref(false);

  onMounted(() => {
    hydrated.value = true;
  });

  watchEffect(() => {
    if (hydrated.value) {
      isMobile.value = matches.value;
    }
  });

  return isMobile;
};
