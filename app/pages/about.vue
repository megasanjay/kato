<script setup lang="ts">
// Public About / FAQ page: explains what Kato is, how to make it the browser's
// new tab page, and answers common questions.
import type { LegalParagraph } from "~/utils/legal";

import { useClipboard } from "@vueuse/core";

useSeoMeta({
  title: "About Kato: a calm, minimal new tab page",
  description:
    "Kato is a free, minimal new tab page with a calming wallpaper, a clock, todos, habits, notes, a Pomodoro timer and RSS feeds. A calm Momentum alternative that works in any browser.",
});

const { limits } = useRuntimeConfig().public;

// The address to paste into browser settings. Taken from the current request
// so it is correct on any deployment without extra configuration.
const siteUrl = useRequestURL().origin;

const { copied, copy } = useClipboard({ copiedDuring: 2000 });

type BrowserGuide = {
  value: string;
  label: string;
  icon: string;
  summary: string;
  steps: string[];
  link?: { label: string; to: string };
};

const browsers: BrowserGuide[] = [
  {
    value: "chrome",
    label: "Chrome",
    icon: "logos:chrome",
    summary:
      "Chrome has no built-in setting for a custom new tab page, so you need a small extension.",
    steps: [
      "Open the Chrome Web Store and search for “custom new tab URL”. Pick a well-reviewed extension that redirects the new tab page to an address you choose.",
      "Click “Add to Chrome”. When you next open a new tab, Chrome may ask whether to keep the change. Choose “Keep it”.",
      "Open the extension's options and paste your Kato address.",
      "Optional: to open Kato when Chrome starts, go to Settings → On startup → “Open a specific page or set of pages” and add the same address.",
    ],
    link: {
      label: "Search the Chrome Web Store",
      to: "https://chromewebstore.google.com/search/custom%20new%20tab%20url",
    },
  },
  {
    value: "firefox",
    label: "Firefox",
    icon: "logos:firefox",
    summary:
      "Firefox can open Kato for new windows on its own. New tabs need the free New Tab Override add-on.",
    steps: [
      "Go to Settings → Home. Under “Homepage and new windows”, choose “Custom URLs…” and paste your Kato address.",
      "Install the New Tab Override add-on from Firefox Add-ons.",
      "In the add-on's options, set the option to “Custom URL” and paste your Kato address.",
      "Open a new tab. If Firefox asks whether to keep the change, choose “Keep Changes”.",
    ],
    link: {
      label: "Get New Tab Override",
      to: "https://addons.mozilla.org/firefox/addon/new-tab-override/",
    },
  },
  {
    value: "brave",
    label: "Brave",
    icon: "logos:brave",
    summary: "Brave can do this from its settings, without an extension.",
    steps: [
      "Go to Settings → Appearance and turn on “Show home button”.",
      "Choose the custom web address option and paste your Kato address.",
      "Go to Settings → New Tab Page and set “New tab page shows” to “Homepage”.",
      "Optional: under Settings → Get started → “On startup”, choose “Open a specific page or set of pages” and add the same address.",
    ],
  },
  {
    value: "safari",
    label: "Safari",
    icon: "logos:safari",
    summary:
      "Safari on Mac can do this from its settings, without an extension.",
    steps: [
      "Open Safari → Settings (⌘ ,) and go to the General tab.",
      "Paste your Kato address into “Homepage”.",
      "Set both “New windows open with” and “New tabs open with” to “Homepage”.",
    ],
  },
  {
    value: "edge",
    label: "Edge",
    icon: "logos:microsoft-edge",
    summary:
      "Edge has no built-in setting for a custom new tab page, so you need a small extension.",
    steps: [
      "Open Edge Add-ons and search for “custom new tab”, or allow extensions from other stores and use one from the Chrome Web Store.",
      "Install the extension. When Edge asks whether to keep the change to your new tab page, choose “Keep changes”.",
      "Open the extension's options and paste your Kato address.",
      "Optional: to open Kato when Edge starts, go to Settings → Start, home, and new tabs → “Open these pages” and add the same address.",
    ],
    link: {
      label: "Search Edge Add-ons",
      to: "https://microsoftedge.microsoft.com/addons/search/custom%20new%20tab",
    },
  },
];

const activeBrowser = ref("chrome");

// Pick the visitor's browser on the client only, so server and client render
// the same initial tab.
onMounted(() => {
  const ua = navigator.userAgent;
  const nav = navigator as Navigator & { brave?: unknown };

  if (nav.brave) {
    activeBrowser.value = "brave";
  } else if (ua.includes("Edg/")) {
    activeBrowser.value = "edge";
  } else if (ua.includes("Firefox/")) {
    activeBrowser.value = "firefox";
  } else if (ua.includes("Safari/") && !ua.includes("Chrome/")) {
    activeBrowser.value = "safari";
  }
});

const browserTabs = browsers.map(({ icon, label, value }) => ({
  icon,
  label,
  value,
}));

const activeGuide = computed(
  () => browsers.find((b) => b.value === activeBrowser.value) ?? browsers[0]!,
);

type Feature = { name: string; description: string };

const features: Feature[] = [
  {
    name: "A calming wallpaper",
    description:
      "A full-screen photo behind everything, that can gently move with your mouse, or your phone's tilt. Kato switches between light and dark mode to suit it.",
  },
  {
    name: "Clock",
    description: "The time and date, big and clear, front and centre.",
  },
  {
    name: "To Do",
    description:
      "A simple task list for today, always one click away from a new tab.",
  },
  {
    name: "Habit tracker",
    description:
      "Tick off daily habits and see your streaks across the whole year.",
  },
  {
    name: "Notes",
    description: "Quick notes for anything you want to keep in view.",
  },
  {
    name: "Pomodoro timer",
    description:
      "Work in focused blocks with breaks in between, right on your new tab.",
  },
  {
    name: "Countdowns",
    description:
      "Count down to birthdays, deadlines and trips, including ones that repeat.",
  },
  {
    name: "RSS feed reader",
    description:
      "Follow your favourite blogs and news sites and see the latest posts without leaving the page.",
  },
];

type FaqItem = { label: string; answer: LegalParagraph[] };

const faqs: FaqItem[] = [
  {
    label: "Do I need an account?",
    answer: [
      "No. The clock, the calming wallpaper and the Pomodoro timer work without signing in.",
      [
        "To Do, Habits, Notes, Countdown and RSS Feed save your content, so they need an account. ",
        { label: "Sign up", to: "/signup" },
        " with just a username and password. Your content then appears on every device and browser you sign in on.",
      ],
    ],
  },
  {
    label: "Why doesn't Kato ask for my email?",
    answer: [
      "Kato keeps as little about you as possible, so it doesn't ask for an email address. That also means there is no reset link to email you.",
      [
        "To recover a forgotten password, turn on two-factor authentication from your ",
        { label: "profile", to: "/profile" },
        ". You can then reset your password with a code from your authenticator app. Without it, a forgotten password can't be recovered.",
      ],
    ],
  },
  {
    label:
      "When I open a new tab, I can't type in the address bar straight away",
    answer: [
      "Browsers put the cursor in the page, not the address bar, when an extension or homepage replaces the new tab page. Press ⌘ L on Mac or Ctrl + L on Windows and Linux to jump to the address bar and start typing.",
    ],
  },
  {
    label: "Can I turn off the wallpaper's motion?",
    answer: [
      [
        "Yes. You can turn wallpaper motion on or off in ",
        { label: "settings", to: "/settings/wallpaper" },
        ".",
      ],
      "On a computer the wallpaper follows your mouse. On a phone it follows how you tilt the phone. Safari on iPhone asks for permission to use motion first; if you say no, the wallpaper just stays still.",
    ],
  },
  {
    label: "How do I switch between light and dark mode?",
    answer: [
      "Kato picks light or dark mode to suit the wallpaper. Use the sun and moon button in the bottom right corner to switch, or on a phone, the menu in the top right corner. Your choice lasts until the end of the day.",
    ],
  },
  {
    label: "Can I hide everything except the clock?",
    answer: [
      "Yes. Press the focus button (a dot in a frame), next to the other buttons in the bottom right corner or next to the menu on a phone, to hide your tabs and keep just the clock and wallpaper on screen. Press it again to bring them back. Kato remembers your choice separately on each device.",
    ],
  },
  {
    label: "Are there any limits?",
    answer: [
      `Each list holds up to ${limits.itemLimit} items. You can track up to ${limits.habit.habitLimit} habits and follow up to ${limits.rss.userFeedLimit} RSS feeds. Kato checks your feeds for new posts about every ${limits.rss.refreshMinutes} minutes.`,
    ],
  },
  {
    label: "Can I use Kato on my phone?",
    answer: [
      "Yes. On a phone, Kato shows a simpler layout: the clock at the top, with To Do, Habits, Countdown and RSS underneath. Swipe left and right, or tap the tabs at the bottom, to move between them. Notes and the Pomodoro timer are only on the desktop layout, and countdowns can be added on your phone but are edited on a computer.",
      "Most mobile browsers don't let you replace the new tab page, so the best way to use Kato on a phone is to add it to your home screen. It then opens full screen, like an app. On iPhone, open Kato in Safari, tap the Share button and choose “Add to Home Screen”. On Android, open Kato in Chrome, tap the menu button and choose “Add to home screen” or “Install app”.",
    ],
  },
  {
    label: "What happens to my data?",
    answer: [
      [
        "Your content is used only to show it back to you. Kato has no ads or tracking cookies and doesn't sell your data. The ",
        { label: "Privacy Policy", to: "/privacy" },
        " has the details. You can delete your account and everything in it from your ",
        { label: "profile", to: "/profile" },
        " at any time.",
      ],
    ],
  },
];

const faqItems = faqs.map((faq, index) => ({
  label: faq.label,
  value: String(index),
  answer: faq.answer,
}));

const segmentsOf = (paragraph: LegalParagraph) =>
  typeof paragraph === "string" ? [paragraph] : paragraph;
</script>

<template>
  <div
    class="bg-muted/90 h-full overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
  >
    <PageHomeBar />

    <UContainer class="max-w-3xl pt-2 pb-10 sm:pt-4 sm:pb-14">
      <div
        class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-10"
      >
        <h1
          class="text-highlighted font-display text-3xl font-semibold tracking-tight"
        >
          About Kato
        </h1>

        <p class="text-default mt-6 leading-relaxed">
          Kato is a quiet place to land every time you open a new tab. It shows
          the time, a calming wallpaper and the things you care about: todos,
          habits, notes, a Pomodoro timer, countdowns and your RSS feeds.
        </p>

        <a
          href="https://www.producthunt.com/products/kato-4?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-kato-4"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-6 inline-block"
        >
          <img
            alt="Kato - A calm new tab page with todos, habits and RSS | Product Hunt"
            width="250"
            height="54"
            class="dark:hidden"
            src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1342921&theme=light&t=1796366372631"
          />
          <img
            alt="Kato - A calm new tab page with todos, habits and RSS | Product Hunt"
            width="250"
            height="54"
            class="hidden dark:block"
            src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1342921&theme=dark&t=1796366372631"
          />
        </a>

        <section class="mt-10">
          <h2 class="text-highlighted text-lg font-semibold">
            A minimal new tab page
          </h2>

          <p class="text-default mt-3 leading-relaxed">
            Most new tab pages are busy: news headlines, shortcuts, ads and
            suggestions you never asked for. You open a tab to do one thing and
            end up somewhere else. Kato takes the opposite approach. You see a
            beautiful photo, the time and nothing else until you reach for it.
          </p>

          <p class="text-default mt-3 leading-relaxed">
            Everything else lives in small panels that stay out of the way. Open
            your todos or habits when you need them and close them when you
            don't. There are no ads, no feeds chosen by an algorithm and no
            tracking cookies.
          </p>
        </section>

        <section class="mt-10">
          <h2 class="text-highlighted text-lg font-semibold">
            What's on your new tab
          </h2>

          <dl class="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <div v-for="feature in features" :key="feature.name">
              <dt class="text-highlighted font-medium">{{ feature.name }}</dt>
              <dd class="text-default mt-1 leading-relaxed">
                {{ feature.description }}
              </dd>
            </div>
          </dl>
        </section>

        <section class="mt-10">
          <h2 class="text-highlighted text-lg font-semibold">
            A Momentum alternative that works in any browser
          </h2>

          <p class="text-default mt-3 leading-relaxed">
            If you like the idea of Momentum or other dashboard-style new tab
            extensions, Kato will feel familiar: a calming wallpaper, the time
            and your tasks in one calm place. The difference is that Kato is a
            website, not an extension. It works in Chrome, Firefox, Safari, Edge
            and Brave, on your laptop and on your phone.
          </p>

          <p class="text-default mt-3 leading-relaxed">
            Kato is free and you don't need an account to use the clock, calming
            wallpaper and Pomodoro timer. Sign up with just a username and
            password to save your todos, habits, notes, countdowns and feeds and
            see them on every device. No email address needed.
          </p>
        </section>

        <section class="mt-10">
          <h2 class="text-highlighted text-lg font-semibold">
            Make Kato your new tab page
          </h2>

          <p class="text-default mt-3 leading-relaxed">
            Copy your Kato address, then follow the steps for your browser.
          </p>

          <div
            class="bg-muted ring-default mt-4 flex items-center gap-2 rounded-lg py-1.5 pr-1.5 pl-3 ring"
          >
            <code class="text-highlighted min-w-0 flex-1 truncate text-sm">
              {{ siteUrl }}
            </code>

            <UButton
              :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
              :label="copied ? 'Copied' : 'Copy'"
              :color="copied ? 'success' : 'neutral'"
              variant="soft"
              size="sm"
              @click="copy(siteUrl)"
            />
          </div>

          <UTabs
            v-model="activeBrowser"
            :items="browserTabs"
            :content="false"
            color="neutral"
            variant="link"
            class="mt-6 w-full"
            :ui="{ list: 'overflow-x-auto', trigger: 'shrink-0' }"
          />

          <div class="mt-5">
            <p class="text-default leading-relaxed">
              {{ activeGuide.summary }}
            </p>

            <ol
              class="text-default mt-3 list-decimal space-y-2 pl-5 leading-relaxed"
            >
              <li v-for="step in activeGuide.steps" :key="step">{{ step }}</li>
            </ol>

            <UButton
              v-if="activeGuide.link"
              :label="activeGuide.link.label"
              :to="activeGuide.link.to"
              target="_blank"
              trailing-icon="i-lucide-external-link"
              color="neutral"
              variant="outline"
              size="sm"
              class="mt-4"
            />
          </div>
        </section>

        <section class="mt-12">
          <h2 class="text-highlighted text-lg font-semibold">
            Frequently asked questions
          </h2>

          <UAccordion
            :items="faqItems"
            type="multiple"
            :unmount-on-hide="false"
            class="mt-2"
            :ui="{ trigger: 'text-base', label: 'text-highlighted' }"
          >
            <template #body="{ item }">
              <p
                v-for="(paragraph, index) in item.answer"
                :key="index"
                class="text-default leading-relaxed [&+&]:mt-3"
              >
                <template
                  v-for="(segment, segmentIndex) in segmentsOf(paragraph)"
                  :key="segmentIndex"
                >
                  <template v-if="typeof segment === 'string'">{{
                    segment
                  }}</template>
                  <NuxtLink
                    v-else
                    :to="segment.to"
                    class="text-highlighted font-medium underline underline-offset-4"
                    >{{ segment.label }}</NuxtLink
                  >
                </template>
              </p>
            </template>
          </UAccordion>
        </section>

        <p class="text-muted mt-12 text-sm">
          See also our
          <NuxtLink
            to="/terms"
            class="text-default font-medium underline-offset-4 hover:underline"
            >Terms of Service</NuxtLink
          >
          and
          <NuxtLink
            to="/privacy"
            class="text-default font-medium underline-offset-4 hover:underline"
            >Privacy Policy</NuxtLink
          >.
        </p>
      </div>
    </UContainer>
  </div>
</template>
