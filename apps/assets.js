// URLs are same-origin in the site and data URLs in the single-file edition.
export function asset(path) {
  return globalThis.gameAssets?.[path] ?? path;
}
