import { indexCatalog } from "./printing-index.ts";
import catalog from "./generated/alpha-clash-card-data.json" with { type: "json" };

/** Printed metadata only. Presence here does not mean engine behavior is implemented. */
export interface PrintedAlphaClashCard {
  id: string;
  name: string;
  cardType: string;
  text?: string;
  colors: readonly string[];
  cost?: { total: number; pips?: Readonly<Record<string, number | undefined>> };
  printings: readonly { id: string; productId: number }[];
}
const printedCards: readonly PrintedAlphaClashCard[] = catalog.cards.map((card) => ({
  ...card,
  printings: card.printings ?? [],
}));
const printedById = indexCatalog(printedCards);

export function getPrintedCard(id: string): PrintedAlphaClashCard {
  const card = printedById.get(id);
  if (!card) throw new Error(`Unknown printed Alpha Clash card: ${id}`);
  return card;
}
