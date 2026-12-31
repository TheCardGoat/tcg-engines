const riotGallery = "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/";
const legacyProxy = "/riftbound/simulator/card-art?asset=";
const mirror = "https://cdn.tcg.online/public/riftbound/cards/v1/";
export const riftboundCardFaceFilename =
  /^[a-f0-9]{40}-[1-9][0-9]{0,4}x[1-9][0-9]{0,4}\.(png|webp|jpg)$/;

export function riftboundCardFaceAsset(url: string) {
  const prefix = [riotGallery, mirror, legacyProxy].find((prefix) => url.startsWith(prefix));
  if (!prefix) return undefined;
  const filename = url.slice(prefix.length).split(/[?#]/)[0]!;
  return riftboundCardFaceFilename.test(filename) ? filename : undefined;
}

/** Preserve original URLs in source data. Serve official faces only from our CDN. */
export function riftboundCardFaceUrl(url: string): string {
  const filename = riftboundCardFaceAsset(url);
  if (filename) return mirror + filename;
  if (url.startsWith(legacyProxy)) return "";
  try {
    const { hostname } = new URL(url.startsWith("//") ? "https:" + url : url);
    if (/(^|\.)(rgpub\.io|riotgames\.com|playriftbound\.com)$/.test(hostname)) return "";
  } catch {
    // Bundled fixtures, local image paths and legacy token routes use relative URLs.
  }
  return url;
}

/** Existing artwork crop and finish metadata is keyed by the original asset path. */
export function riftboundCardFaceSource(url: string | undefined) {
  const filename = url && riftboundCardFaceAsset(url);
  return filename ? riotGallery + filename : url;
}
