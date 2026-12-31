/**
 * Full printed card database.
 *
 * Every published Alpha Clash card, straight from the TCGCSV ingestion in
 * `generated/alpha-clash-card-data.json` — including cards whose behavior
 * planes are still awaiting hand authoring. Presence here is a display/search
 * fact, not an engine-completeness claim; the executable catalog remains
 * `officialCatalog` in `index.ts`.
 */
import { indexCatalog } from "./printing-index.ts";
import catalog from "./generated/alpha-clash-card-data.json" with { type: "json" };

export interface PrintedAlphaClashPrinting {
  readonly id: string;
  readonly groupId: number;
  readonly setName: string;
  readonly collectorNumber: string;
  readonly rarity: string | null;
  readonly productId: number;
}

export interface PrintedAlphaClashCardRecord {
  readonly cardType: "contender" | "clash" | "clashground" | "accessory" | "action";
  readonly subtype?: string;
  readonly id: string;
  readonly name: string;
  readonly colors: readonly string[];
  readonly rarity?: string;
  readonly planet?: string;
  readonly text?: string;
  readonly cost?: { readonly total: number; readonly pips?: Readonly<Record<string, number>> };
  readonly attachCost?: Readonly<Record<string, number>>;
  readonly counterTags?: readonly string[];
  readonly affiliation?: string;
  readonly characterName?: string;
  readonly locationName?: string;
  readonly health?: number;
  readonly attack?: number;
  readonly defense?: number;
  readonly sourceUrl?: string;
  readonly printings?: readonly PrintedAlphaClashPrinting[];
}

/** Every published card, canonical first-class records with folded reprints. */
export const printedCatalog: readonly PrintedAlphaClashCardRecord[] =
  catalog.cards as PrintedAlphaClashCardRecord[];

const printedById = indexCatalog(printedCatalog);

export function getPrintedCardRecord(id: string): PrintedAlphaClashCardRecord {
  const card = printedById.get(id);
  if (!card) throw new Error(`Unknown printed Alpha Clash card: ${id}`);
  return card;
}

export function hasPrintedCardRecord(id: string): boolean {
  return printedById.has(id);
}

/** Distinct print sets in publication order of first appearance. */
export const printedSets: readonly string[] = [
  ...new Set(
    printedCatalog.flatMap((card) => (card.printings ?? []).map((printing) => printing.setName)),
  ),
];
