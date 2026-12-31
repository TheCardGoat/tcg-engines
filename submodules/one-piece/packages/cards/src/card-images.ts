import projectImages from "./project-images.generated.json" with { type: "json" };

const available = new Set(projectImages);
const base = "https://cdn.tcg.online/public/one-piece/cards";

type Printing = { readonly id: string; readonly setCode: string };

/** Source URLs in the catalog are references. A display image must be in
 * the reviewed project inventory for this exact set and printing. */
export function onePiecePrintingImageUrl(printing: Printing | undefined): string | undefined {
  if (!printing) return undefined;
  const path = printing.setCode.toUpperCase() + "/" + printing.id;
  return available.has(path) ? base + "/" + path + ".webp" : undefined;
}

export function onePieceCardImageUrl(
  card: { readonly id: string; readonly printings: readonly Printing[] },
  id: string,
): string | undefined {
  const exact = card.printings.find((printing) => printing.id === id);
  return onePiecePrintingImageUrl(exact ?? (card.id === id ? card.printings[0] : undefined));
}
