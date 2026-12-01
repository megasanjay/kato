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
    title: "3. Your content",
    body: [
      "You keep ownership of the content you add to Kato, such as notes, todos, countdowns and RSS feed subscriptions.",
      "You give us permission to store, process and display that content only as needed to run the service for you.",
    ],
  },
  {
    title: "4. Acceptable use",
    body: [
      "Do not use Kato to break the law, infringe on the rights of others, distribute malware, or attempt to access accounts or systems you are not authorized to use.",
      "Do not interfere with the service, including by scraping it at high volume or attempting to overload or disrupt it.",
    ],
  },
  {
    title: "5. Third-party content",
    body: [
      "Kato shows content from third parties, including wallpapers and articles from RSS feeds you subscribe to. That content belongs to its respective owners, and we are not responsible for its accuracy or availability.",
    ],
  },
  {
    title: "6. Availability and changes",
    body: [
      "We may change, suspend or discontinue any part of Kato at any time. We aim to keep the service running smoothly but do not guarantee it will always be available or free of errors.",
    ],
  },
  {
    title: "7. Termination",
    body: [
      "You can stop using Kato at any time. We may suspend or close accounts that violate these terms.",
    ],
  },
  {
    title: "8. Disclaimer and limitation of liability",
    body: [
      'Kato is provided "as is" without warranties of any kind. To the fullest extent permitted by law, we are not liable for any indirect, incidental or consequential damages, or for any loss of data, arising from your use of the service.',
    ],
  },
  {
    title: "9. Changes to these terms",
    body: [
      "We may update these terms from time to time. When we do, we will update the date at the top of this page. Continuing to use Kato after an update means you accept the revised terms.",
    ],
  },
];
</script>

<template>
  <div class="bg-muted/90 h-full overflow-y-auto backdrop-blur-md">
    <UContainer class="max-w-3xl py-10 sm:py-14">
      <div class="bg-default ring-default rounded-2xl p-6 shadow-sm ring sm:p-10">
        <UButton
          icon="i-heroicons-arrow-left-20-solid"
          label="Home"
          to="/"
          color="neutral"
          variant="ghost"
          size="sm"
          class="-ml-2 mb-6"
        />

        <h1 class="text-highlighted text-3xl font-semibold tracking-tight">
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
