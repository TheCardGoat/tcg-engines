/**
 * Official card artwork resolution.
 *
 * `card-artwork.json` pins every canonical card, printing, and TCGplayer
 * product to its immutable CDN asset under
 * `https://cdn.tcg.online/public/alpha-clash/cards/`. Printings listed in
 * `missingPrintings` have no published face; callers must fall back to the
 * card back instead of borrowing another printing's artwork.
 */
import artwork from "./generated/card-artwork.json" with { type: "json" };

const baseUrl = "https://cdn.tcg.online/public/alpha-clash/cards/";
const cardPaths = artwork.cards as Readonly<Record<string, string>>;
const printingPaths = artwork.printings as Readonly<Record<string, string>>;
const productPaths = artwork.products as Readonly<Record<string, string>>;
const missingPrintings: ReadonlySet<string> = new Set(artwork.missingPrintings);

/** CDN artwork for a canonical card id or a specific printing id. */
export function officialCardImageUrl(cardOrPrintingId: string): string | undefined {
  const path = printingPaths[cardOrPrintingId] ?? cardPaths[cardOrPrintingId];
  return path ? `${baseUrl}${path}` : undefined;
}

/** CDN artwork for a TCGplayer product id. */
export function officialProductImageUrl(productId: number): string | undefined {
  const path = productPaths[String(productId)];
  return path ? `${baseUrl}${path}` : undefined;
}

/** True when the printing id is known to have no published artwork. */
export function hasMissingArtwork(printingId: string): boolean {
  return missingPrintings.has(printingId);
}
