// Mirrors each page's title/description into og:title/og:description so
// link previews and search snippets stay in sync without repeating them.
import { InferSeoMetaPlugin } from "@unhead/vue/plugins";

export default defineNuxtPlugin(() => {
  injectHead().use(InferSeoMetaPlugin());
});
