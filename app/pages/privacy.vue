<script setup lang="ts">
// Public Privacy Policy page linked from the login and signup flows and the
// Terms of Service.
import type { LegalSection } from "~/utils/legal";

useSeoMeta({
  title: "Privacy Policy",
  description: "What Kato collects, why, and how to delete it.",
});

const lastUpdated = "December 3, 2026";

const intro =
  "Kato is built to collect as little about you as possible. We don't ask for your email address, show ads, or sell or share your data. This page explains what we do keep and why.";

const sections: LegalSection[] = [
  {
    title: "1. Your account",
    body: ["When you sign up we store:"],
    list: [
      "Your username and the first and last name you enter.",
      "Your password, stored only as a one-way Argon2id hash. We never see or store the password itself.",
      "If you turn on two-factor authentication, the secret your authenticator app uses to generate codes.",
    ],
  },
  {
    title: "2. What you add to Kato",
    body: [
      "We store the content you create so we can show it back to you: todos, notes, habits and the days you complete them, countdowns, and the RSS feeds you subscribe to. We also save a few settings, such as the tab you last had open, your countdown style and whether wallpaper motion is on.",
      "This content is only used to run Kato for you. We don't analyze it, use it for advertising, or share it with anyone.",
    ],
  },
  {
    title: "3. Cookies and browser storage",
    body: ["Kato doesn't use advertising or tracking cookies. It uses:"],
    list: [
      "A session cookie that keeps you signed in. It is encrypted and expires after 30 days.",
      "A cookie that remembers your Pomodoro timer for up to a day, so it keeps running if you reload the page.",
      "A cookie that remembers whether you've hidden your tabs on that device, for up to a year.",
      "Your browser's local storage to remember light or dark mode, including a manual override for the current day, and, on a phone, which tab you last had open.",
    ],
    afterList: [
      [
        "You can remove all of this at any time with “Clear data on this device” on your ",
        { label: "profile", to: "/profile" },
        ", or from your browser's settings. Doing so signs you out on that device but doesn't touch your account.",
      ],
    ],
  },
  {
    title: "4. Motion sensors",
    body: [
      "If wallpaper motion is on and you use Kato on a phone or tablet, Kato reads your device's tilt (its orientation sensor) so the wallpaper can move with it. These readings are used only on your device to draw the wallpaper. They are never sent to Kato's servers or anyone else, and they aren't stored.",
      [
        "Some browsers, such as Safari on iPhone, ask before sharing this. If you say no, the wallpaper simply stays still. You can turn wallpaper motion off at any time in ",
        { label: "settings", to: "/settings/wallpaper" },
        ".",
      ],
    ],
  },
  {
    title: "5. Analytics",
    body: [
      "We use Umami, a privacy-focused analytics tool that we host ourselves, to see how Kato is used overall: which pages are visited, the referring site, and your browser, operating system, device type and country. Umami doesn't use cookies, doesn't store your IP address and doesn't follow you across other websites. The data never goes to a third-party analytics company.",
    ],
  },
  {
    title: "6. Services Kato loads from",
    body: [
      "Some parts of Kato are loaded directly by your browser from other services. Like any website, they receive your IP address and basic browser information when they do:",
    ],
    list: [
      "Unsplash, which hosts the wallpaper photos.",
      "DiceBear, which draws your profile avatar and the RSS feed icons. Avatars are generated from a random account ID and feed icons from a scrambled version of the feed address, so DiceBear never learns your name or which feeds you follow.",
    ],
  },
  {
    title: "7. RSS feeds and sharing",
    body: [
      "Kato's server fetches the RSS feeds you subscribe to, so the sites behind those feeds don't see your visits to Kato. When you open an article, you go to that site directly and its own privacy policy applies.",
      "If you share a habit streak on X, Kato opens X's post screen and nothing is posted unless you choose to. Anything you share there is covered by X's privacy policy.",
    ],
  },
  {
    title: "8. Keeping and deleting your data",
    body: [
      "We keep your account and content for as long as your account exists.",
      [
        "You can delete your account at any time from your ",
        { label: "profile", to: "/profile" },
        ". This permanently removes your account and everything in it, including your todos, notes, habits, countdowns, RSS subscriptions and settings, from Kato's database right away. It can't be undone.",
      ],
      "We keep database backups for 30 days so Kato can recover from failures. After you delete your account, copies of your data may remain in these backups until they expire, at most 30 days later. Backups are only used for recovery and are never used to restore a deleted account.",
    ],
  },
  {
    title: "9. Security",
    body: [
      "Passwords are hashed with Argon2id, sessions are encrypted, and you can protect your account with two-factor authentication. No system is perfectly secure, but we work to keep your data safe.",
    ],
  },
  {
    title: "10. Changes to this policy",
    body: [
      "We may update this policy as Kato changes. When we do, we will update the date at the top of this page. Continuing to use Kato after an update means you accept the revised policy.",
    ],
  },
];
</script>

<template>
  <LegalPage
    title="Privacy Policy"
    :last-updated="lastUpdated"
    :intro="intro"
    :sections="sections"
  />
</template>
