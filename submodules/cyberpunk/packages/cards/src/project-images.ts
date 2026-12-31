import inventory from "./project-images.generated.json" with { type: "json" };

const available = new Set(inventory);
const CYBERPUNK_CARD_IMAGE_BASE = "https://cdn.tcg.online/public/cyberpunk/cards";

function normalizeCollectorNumberForImagePath(collectorNumber: string): string {
  return collectorNumber
    .toLowerCase()
    .replace(/^\u03b1/, "a")
    .replace(/^\u03b2/, "b");
}

/** Match only an inventoried printing, including the case of its product folder.
 * The shared printing contract uses an empty string when there is no face. */
export function getCyberpunkPrintingImageUrl(setCode: string, collectorNumber: string): string {
  const key = `${setCode}/${normalizeCollectorNumberForImagePath(collectorNumber)}.webp`;
  return available.has(key) ? `${CYBERPUNK_CARD_IMAGE_BASE}/${key}` : "";
}
