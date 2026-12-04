// Removes everything Kato keeps in this browser: the session (by signing out),
// cookies, local and session storage, and any caches or IndexedDB databases.
// Account data on the server is untouched.
export const useClearDeviceData = () => {
  const { clear } = useUserSession();

  return async () => {
    // The session cookie is httpOnly, so only the server can remove it.
    await clear().catch(() => {});

    // Every other cookie, such as the Pomodoro timer.
    for (const entry of document.cookie.split(";")) {
      const name = entry.split("=")[0]?.trim();

      if (name) {
        document.cookie = `${name}=; Max-Age=0; path=/`;
      }
    }

    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Storage blocked (e.g. some private modes): nothing was saved there.
    }

    // Kato doesn't use these today; cleared so the button stays complete if a
    // library or future feature starts to.
    try {
      if ("caches" in window) {
        for (const key of await caches.keys()) {
          await caches.delete(key);
        }
      }

      for (const db of (await indexedDB.databases?.()) ?? []) {
        if (db.name) indexedDB.deleteDatabase(db.name);
      }
    } catch {
      // Unsupported in this browser.
    }

    // A full page load, so nothing held in memory survives either.
    window.location.assign("/");
  };
};
