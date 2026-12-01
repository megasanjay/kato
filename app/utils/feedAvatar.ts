// Each feed gets a stable generated avatar so its card, filter chip and posts
// read as one at a glance. The seed is a hash of the URL, so DiceBear never
// sees which feeds someone follows.
export const feedAvatar = (url: string) => {
  let hash = 0;

  for (const char of url) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  const seed = (hash >>> 0).toString(36);

  return `https://api.dicebear.com/11.x/loops/svg?seed=${seed}&animation=true`;
};

export const feedHostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
