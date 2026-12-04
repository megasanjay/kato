// Minimal mode hides the home page tabs, leaving the clock on the wallpaper.
// Kept per device (phone and desktop can differ) in a cookie rather than local
// storage, so the server renders the page the right way and the tabs don't
// flash in and out on load.
export const useMinimalMode = () => {
  const cookie = useCookie<boolean>("kato-minimal-mode", {
    default: () => false,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  // Shared across components; the cookie only stores it.
  const enabled = useState("minimal-mode", () => cookie.value === true);

  const toggle = () => {
    enabled.value = !enabled.value;
    cookie.value = enabled.value;
  };

  return { enabled, toggle };
};
