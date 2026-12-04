<script setup lang="ts">
// Shared layout for the public legal pages (Terms of Service, Privacy Policy).
import type { LegalParagraph, LegalSection } from "~/utils/legal";

defineProps<{
  title: string;
  lastUpdated: string;
  intro?: string;
  sections: LegalSection[];
}>();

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
          {{ title }}
        </h1>

        <p class="text-muted mt-2 text-sm">Last updated {{ lastUpdated }}</p>

        <p v-if="intro" class="text-default mt-6 leading-relaxed">
          {{ intro }}
        </p>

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

            <ul
              v-if="section.list?.length"
              class="text-default mt-3 list-disc space-y-2 pl-5 leading-relaxed"
            >
              <li v-for="item in section.list" :key="item">{{ item }}</li>
            </ul>

            <p
              v-for="(paragraph, index) in section.afterList"
              :key="`after-${index}`"
              class="text-default mt-3 leading-relaxed"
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
          </section>
        </div>
      </div>
    </UContainer>
  </div>
</template>
