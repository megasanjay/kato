// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-01-16",
  css: ["~/assets/css/main.css"],
  devtools: { enabled: true },
  nitro: {
    // Runs inside the server process (and so inside the Docker container).
    // The task only refreshes feeds older than limits.rss.refreshMinutes.
    experimental: { tasks: true },
    scheduledTasks: {
      "*/15 * * * *": ["rss:refresh"],
    },
  },
  // Production only, because Nuxt DevTools shows the app in a frame. The
  // Content-Security-Policy is set in server/plugins/csp.ts.
  $production: {
    routeRules: {
      "/**": {
        headers: {
          "Strict-Transport-Security": "max-age=31536000",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
        },
      },
    },
  },
  modules: ["@nuxt/ui", "nuxt-auth-utils", "dayjs-nuxt"],
  // @nuxt/fonts is registered by @nuxt/ui, which only loads 400-700.
  // 300 is needed for the `font-light` text under the clock.
  fonts: {
    defaults: {
      weights: [300, 400, 500, 600, 700],
    },
  },
  dayjs: {
    locales: ["en"],
    plugins: ["relativeTime", "utc", "timezone", "dayOfYear"],
    defaultLocale: "en",
  },
  runtimeConfig: {
    session: {
      maxAge: 60 * 60 * 24 * 30, // 1 month
    },
    // Server-only. OpenRouter tries these models in order, moving on when one
    // errors.
    openrouter: {
      apiKey: process.env.OPENROUTER_API_KEY || "",
      countdownModels: ["upstage/solar-mini-4-5", "inclusionai/ling-3.0-flash"],
      // Per-user limits on /api/countdown/parse.
      countdownRateLimit: { perMinute: 10, perDay: 100 },
      // Long enough for a pasted booking confirmation or invitation.
      countdownTextMaxLength: 2000,
      // Events returned from one piece of text.
      countdownMaxEvents: 10,
    },
    public: {
      // Canonical origin used for sitemap, robots.txt, canonical links and
      // Open Graph URLs. Override with NUXT_PUBLIC_SITE_URL for other hosts.
      siteUrl: "https://kato.day",
      limits: {
        itemLimit: 100,
        itemWarnThreshold: 90,
        text: {
          titleMaxLength: 120,
          noteMaxLength: 500,
          todoMaxLength: 500,
          habitMaxLength: 100,
        },
        habit: {
          habitLimit: 20,
          historyDays: 371, // covers the 53-week year view
        },
        countdown: {
          recurrenceMin: 1,
          recurrenceMax: 365,
        },
        rss: {
          userFeedLimit: 10,
          // Posts kept per feed in the database (older ones are trimmed).
          itemsPerFeed: 100,
          // Posts shown in the feed list, newest first across all feeds.
          itemsShown: 50,
          staleHours: 6,
          refreshMinutes: 60,
          feedTitleMaxLength: 200,
          itemTitleMaxLength: 500,
          itemDescriptionMaxLength: 1000,
        },
      },
    },
  },
  vue: {
    compilerOptions: {
      // Wallpaper parallax (img-auto-parallax), registered on the client only.
      isCustomElement: (tag) => tag === "img-auto-parallax",
    },
  },
  vite: {
    optimizeDeps: {
      // Ships its own wasm/model assets that pre-bundling would break.
      exclude: ["img-auto-parallax", "onnxruntime-web"],
      // CommonJS packages that need converting before the browser can load them.
      include: [
        "dayjs",
        "dayjs/plugin/updateLocale",
        "dayjs/plugin/relativeTime",
        "dayjs/plugin/dayOfYear",
        "dayjs/plugin/utc",
        "@faker-js/faker",
        "blurhash",
      ],
    },
  },
});
