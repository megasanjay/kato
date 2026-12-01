<script setup lang="ts">
// Public Terms of Service page linked from the login and signup flows.
useSeoMeta({
  title: "Terms of Service",
  description: "The terms that apply when you use Kato.",
});

const lastUpdated = "November 30, 2026";

const sections = [
  {
    title: "1. Acceptance of these terms",
    body: [
      "By creating an account or using Kato, you agree to these Terms of Service. If you do not agree, please do not use the service.",
    ],
  },
  {
    title: "2. Your account",
    body: [
      "You are responsible for keeping your login credentials secure and for all activity that happens under your account.",
      "You must provide accurate information when you sign up and keep it up to date. Let us know promptly if you believe your account has been accessed without your permission.",
    ],
  },
  {
    title: "3. Two-factor authentication and password recovery",
    body: [
      "Two-factor authentication is optional. You can turn it on at any time from your profile by scanning a QR code with an authenticator app. It is not required to log in, and we will remind you on the home page while it is turned off.",
      "You must turn on two-factor authentication before you can change your password. Once it is on, you will be asked for a one-time code from your authenticator app when you change your password, reset a forgotten password or turn two-factor authentication off.",
      "Kato does not use email for account recovery. The only way to reset a forgotten password is with a code from your authenticator app. If you have not set up two-factor authentication, or you lose access to your authenticator app, your account cannot be recovered and you will need to create a new one. Content in the old account will not be transferred.",
      "Keep your authenticator app and device secure. Anyone with access to both your password and your authenticator codes can change your password.",
    ],
  },
  {
    title: "4. Your content",
    body: [
      "You keep ownership of the content you add to Kato, such as notes, todos, habits and the days you complete them, countdowns and RSS feed subscriptions.",
      "You give us permission to store, process and display that content only as needed to run the service for you.",
    ],
  },
  {
    title: "5. Sharing your content",
    body: [
      "Kato lets you share some of your content outside the service, for example by exporting a habit streak as an image or posting a text version of it on X. Images are created on your device, and Kato never posts on your behalf: sharing on X opens X's own post screen, and nothing is published unless you choose to post it.",
      "You decide what to share and are responsible for it. Anything you post on another service is subject to that service's own terms and policies, and we cannot remove it for you.",
      'Shared images and posts include a "kato.day" credit to show where they came from.',
    ],
  },
  {
    title: "6. Acceptable use",
    body: [
      "Do not use Kato to break the law, infringe on the rights of others, distribute malware, or attempt to access accounts or systems you are not authorized to use.",
      "Do not interfere with the service, including by scraping it at high volume or attempting to overload or disrupt it.",
    ],
  },
  {
    title: "7. Third-party content",
    body: [
      "Kato shows content from third parties, including wallpapers and articles from RSS feeds you subscribe to. That content belongs to its respective owners, and we are not responsible for its accuracy or availability.",
    ],
  },
  {
    title: "8. Availability and changes",
    body: [
      "We may change, suspend or discontinue any part of Kato at any time. We aim to keep the service running smoothly but do not guarantee it will always be available or free of errors.",
    ],
  },
  {
    title: "9. Termination",
    body: [
      "You can stop using Kato at any time. We may suspend or close accounts that violate these terms.",
    ],
  },
  {
    title: "10. Disclaimer and limitation of liability",
    body: [
      'Kato is provided "as is" without warranties of any kind. To the fullest extent permitted by law, we are not liable for any indirect, incidental or consequential damages, or for any loss of data, arising from your use of the service.',
    ],
  },
  {
    title: "11. Changes to these terms",
    body: [
      "We may update these terms from time to time. When we do, we will update the date at the top of this page. Continuing to use Kato after an update means you accept the revised terms.",
    ],
  },
];
</script>

<template>
  <div class="bg-muted/90 h-full overflow-y-auto backdrop-blur-md">
    <UContainer class="max-w-3xl py-10 sm:py-14">
      <div
        class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-10"
      >
        <UButton
          icon="i-heroicons-arrow-left-20-solid"
          label="Home"
          to="/"
          color="neutral"
          variant="ghost"
          size="sm"
          class="mb-6 -ml-2"
        />

        <h1
          class="text-highlighted font-display text-3xl font-semibold tracking-tight"
        >
          Terms of Service
        </h1>

        <p class="text-muted mt-2 text-sm">Last updated {{ lastUpdated }}</p>

        <div class="mt-10 space-y-8">
          <section v-for="section in sections" :key="section.title">
            <h2 class="text-highlighted text-lg font-semibold">
              {{ section.title }}
            </h2>

            <p
              v-for="(paragraph, index) in section.body"
              :key="index"
              class="text-default mt-3 leading-relaxed"
            >
              {{ paragraph }}
            </p>
          </section>
        </div>
      </div>
    </UContainer>
  </div>
</template>
