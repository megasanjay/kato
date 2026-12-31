// The other security headers are fixed, so they live in nuxt.config.ts
// (routeRules). This one needs a new nonce per page, because Nuxt and the color
// mode scripts are inline. A page must therefore never be cached or prerendered.

// Adding a third-party script, image host or browser-side API call means adding
// it here too, or production blocks it.
const buildPolicy = (nonce: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://umami.sanjaysoundarajan.dev`,
    // Vue style bindings and Nuxt UI's theme colors are inline styles.
    "style-src 'self' 'unsafe-inline'",
    // data: covers the blurhash previews and the 2FA QR code.
    "img-src 'self' data: blob: https://images.unsplash.com https://plus.unsplash.com https://api.dicebear.com https://api.producthunt.com",
    // Icons fall back to Iconify when Kato's own icon endpoint is slow.
    "connect-src 'self' https://umami.sanjaysoundarajan.dev https://api.iconify.design",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

export default defineNitroPlugin((nitroApp) => {
  // Vite's dev client and Nuxt DevTools need inline scripts, sockets and frames.
  if (import.meta.dev) return;

  nitroApp.hooks.hook("render:html", (html, { event }) => {
    const nonce = Buffer.from(
      crypto.getRandomValues(new Uint8Array(16)),
    ).toString("base64");
    const addNonce = (chunk: string) =>
      chunk.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);

    // html.body is left out on purpose: it holds user content, and a script
    // injected there must not be given the nonce.
    html.head = html.head.map(addNonce);
    html.bodyPrepend = html.bodyPrepend.map(addNonce);
    html.bodyAppend = html.bodyAppend.map(addNonce);

    setResponseHeader(event, "Content-Security-Policy", buildPolicy(nonce));
  });
});
