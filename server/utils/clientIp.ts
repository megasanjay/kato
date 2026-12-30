import { BlockList, isIP } from "node:net";
import type { H3Event } from "h3";

// Cloudflare's edge addresses, from https://www.cloudflare.com/ips/. They
// rarely change. If one is missing, visitors behind it share a rate limit.
const cloudflareAddresses = new BlockList();
for (const [net, prefix] of [
  ["173.245.48.0", 20],
  ["103.21.244.0", 22],
  ["103.22.200.0", 22],
  ["103.31.4.0", 22],
  ["141.101.64.0", 18],
  ["108.162.192.0", 18],
  ["190.93.240.0", 20],
  ["188.114.96.0", 20],
  ["197.234.240.0", 22],
  ["198.41.128.0", 17],
  ["162.158.0.0", 15],
  ["104.16.0.0", 13],
  ["104.24.0.0", 14],
  ["172.64.0.0", 13],
  ["131.0.72.0", 22],
] as const) {
  cloudflareAddresses.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["2400:cb00::", 32],
  ["2606:4700::", 32],
  ["2803:f800::", 32],
  ["2405:b500::", 32],
  ["2405:8100::", 32],
  ["2a06:98c0::", 29],
  ["2c0f:f248::", 32],
] as const) {
  cloudflareAddresses.addSubnet(net, prefix, "ipv6");
}

const isCloudflare = (ip: string) => {
  const family = isIP(ip);

  return (
    family !== 0 &&
    cloudflareAddresses.check(ip, family === 6 ? "ipv6" : "ipv4")
  );
};

/**
 * The visitor's IP address, for rate limiting. Expects the app to sit behind a
 * reverse proxy that sets X-Forwarded-For, optionally with Cloudflare in front.
 */
export const getClientIp = (event: H3Event): string => {
  // The last entry is the one our own proxy added. Earlier ones come from the
  // client, who could change them on every request to dodge a limit.
  const forwarded = getRequestHeader(event, "x-forwarded-for")
    ?.split(",")
    .at(-1)
    ?.trim();
  const peer = forwarded || getRequestIP(event) || "unknown";

  // Anyone reaching the server directly can fake this header, so it only
  // counts when the request really came through Cloudflare.
  const visitor = getRequestHeader(event, "cf-connecting-ip")?.trim();

  return visitor && isIP(visitor) && isCloudflare(peer) ? visitor : peer;
};
