import { officialCardImageUrl } from "./artwork.ts";
import { printedCatalog } from "./printed-database.ts";
import type { PrintedAlphaClashCardRecord } from "./printed-database.ts";

/**
 * Atelier (alt-art acquisition/rental) data export for Alpha Clash.
 *
 * The platform atelier backend needs a game-agnostic view of a card's
 * printings — which ones are "alternate art" (require ownership), how they are
 * priced, and which printing is the free default. This module bridges the
 * printed Alpha Clash catalog into that view without leaking engine concerns.
 *
 * Alpha Clash's alt-art rule is canonical-first: a card's earliest published
 * printing (the definition's own identity) is the free base; every later
 * printing — Kickstarter editions, Year-of-the-Dragon reprints, promos — is an
 * ownable alternate-art tier. Rule 201.3 makes every printing the same card,
 * so the art model is "cosmetic": a selection changes only the displayed
 * image, never engine state.
 *
 * Printings without a published face are excluded from this projection
 * entirely: they cannot be rendered, selected, or sold. The deck builder
 * surfaces them separately as "art not available yet".
 *
 * Rarity → pricing-code mapping: `iconic-rare` → `iconic`, `alpha-rare` →
 * `enchanted` (Alpha Clash's rarest tier anchors the cross-game calibration
 * at 120 marks permanent), `starter-rare` → `special`.
 */

/**
 * Atelier pricing-code taxonomy used by the platform alt-art
 * acquisition/rental system. This is NOT an Alpha Clash card rarity — it is
 * the set of price-bucket keys shared across games so the platform can apply a
 * single pricing table. Defined locally in the game submodule because game
 * workspaces cannot depend on `@tcg/api-core`. The literal values are
 * intentionally identical to `platform/.../engagement.ts::AltArtRarityCode` so
 * the platform adapter accepts them via structural typing.
 */
export type AltArtRarityCode =
  | "common"
  | "uncommon"
  | "rare"
  | "super_rare"
  | "legendary"
  | "epic"
  | "iconic"
  | "enchanted"
  | "promo"
  | "special";

/**
 * Maps printed Alpha Clash rarities to their atelier pricing codes.
 * `alpha-rare` anchors the cross-game calibration target at `enchanted`
 * (120 marks permanent).
 */
export const ALPHA_CLASH_RARITY_TO_CODE: Readonly<Record<string, AltArtRarityCode>> = {
  common: "common",
  uncommon: "uncommon",
  rare: "rare",
  epic: "epic",
  legendary: "legendary",
  "iconic-rare": "iconic",
  "alpha-rare": "enchanted",
  "starter-rare": "special",
  promo: "promo",
};

/**
 * Game-agnostic projection of a single Alpha Clash printing. Mirrors the
 * platform adapter's `AltArtPrintingInfo` shape so the adapter can pass these
 * straight through. Art and printing are 1:1 (every printing carries its own
 * illustration), so `artId` degenerates to `printingId`.
 */
export interface AlphaClashPrintingInfo {
  printingId: string;
  artId: string;
  canonicalId: string;
  setName: string;
  collectorNumber: string;
  rarity: string | null;
  imageUrl: string;
}

/** Printed cards with at least one published face, in catalog order. */
const collectibleCatalog: readonly PrintedAlphaClashCardRecord[] = printedCatalog.filter((card) =>
  (card.printings ?? []).some((printing) => officialCardImageUrl(printing.id)),
);

interface PrintingEntry {
  info: AlphaClashPrintingInfo;
  /** Canonical (default/free) printing of the card, by printing id. */
  defaultPrintingId: string;
}

function toPrintingEntry(
  card: PrintedAlphaClashCardRecord,
  printing: NonNullable<PrintedAlphaClashCardRecord["printings"]>[number],
): PrintingEntry | null {
  const imageUrl = officialCardImageUrl(printing.id);
  if (!imageUrl) return null;
  return {
    info: {
      printingId: printing.id,
      artId: printing.id,
      canonicalId: card.id,
      setName: printing.setName,
      collectorNumber: printing.collectorNumber,
      rarity: printing.rarity ?? card.rarity ?? null,
      imageUrl,
    },
    // The printings array is canonical-first: the earliest published printing
    // (usually the definition's own identity) is the free default.
    defaultPrintingId: (card.printings ?? [])[0]?.id ?? printing.id,
  };
}

/**
 * Memoized index of every collectible printing across the printed catalog,
 * keyed by printing id. Built once at module load.
 */
const printingEntriesById: ReadonlyMap<string, PrintingEntry> = (() => {
  const map = new Map<string, PrintingEntry>();
  for (const card of collectibleCatalog) {
    for (const printing of card.printings ?? []) {
      const entry = toPrintingEntry(card, printing);
      if (entry && !map.has(printing.id)) map.set(printing.id, entry);
    }
  }
  return map;
})();

/**
 * Memoized index of canonical card id → its collectible printings. Built once
 * at module load.
 */
const printingEntriesByCanonicalId: ReadonlyMap<string, PrintingEntry[]> = (() => {
  const map = new Map<string, PrintingEntry[]>();
  for (const entry of printingEntriesById.values()) {
    const list = map.get(entry.info.canonicalId) ?? [];
    list.push(entry);
    map.set(entry.info.canonicalId, list);
  }
  return map;
})();

const printedIds: ReadonlySet<string> = new Set(collectibleCatalog.map((card) => card.id));

/**
 * Resolve the canonical card id for any Alpha Clash card id or printing id.
 * Returns `null` for unknown ids and for printings without published artwork.
 */
export function getAlphaClashCanonicalForCardId(cardId: string): string | null {
  return (
    printingEntriesById.get(cardId)?.info.canonicalId ?? (printedIds.has(cardId) ? cardId : null)
  );
}

/**
 * Every canonical id with at least one published-face printing. Cards whose
 * printings are all faceless are excluded (nothing to display or sell).
 */
export function listAlphaClashCanonicalIds(): string[] {
  return Array.from(printingEntriesByCanonicalId.keys());
}

/**
 * Every collectible printing of the canonical card (canonical printing
 * first). Returns `[]` for an unknown canonical id.
 */
export function getAlphaClashPrintingInfosForCanonical(
  canonicalId: string,
): AlphaClashPrintingInfo[] {
  return (printingEntriesByCanonicalId.get(canonicalId) ?? []).map((entry) => entry.info);
}

/**
 * Look up a single collectible printing by id. Returns `null` for unknown ids
 * and for printings without published artwork.
 */
export function getAlphaClashPrintingInfo(printingId: string): AlphaClashPrintingInfo | null {
  return printingEntriesById.get(printingId)?.info ?? null;
}

/**
 * The free default printing for a canonical card: the earliest published
 * printing with artwork. Returns `null` for an unknown canonical id.
 */
export function defaultAlphaClashPrintingId(canonicalId: string): string | null {
  return printingEntriesByCanonicalId.get(canonicalId)?.[0]?.defaultPrintingId ?? null;
}

/**
 * True if the printing is an alternate-art printing: any collectible printing
 * that is not the card's free default (Kickstarter editions, later-set
 * reprints, promos). Faceless printings are not in the projection, so they
 * resolve to `false`.
 */
export function isAlphaClashAlternateArtPrinting(printingId: string): boolean {
  const entry = printingEntriesById.get(printingId);
  if (!entry) return false;
  return entry.defaultPrintingId !== printingId;
}

/**
 * Security boundary: confirm `printingId` is genuinely a printing of the given
 * canonical card. Prevents crafted `artSelections` from selecting a printing
 * that belongs to a DIFFERENT gameplay card. Returns `false` for unknown
 * printing ids.
 */
export function isAlphaClashPrintingOfCanonical(printingId: string, canonicalId: string): boolean {
  return getAlphaClashPrintingInfo(printingId)?.canonicalId === canonicalId;
}

/**
 * Atelier pricing code for an Alpha Clash printing — what the platform atelier
 * uses to price a printing in Marks
 * (see {@link ALPHA_CLASH_RARITY_TO_CODE}). Falls back to the card's rarity,
 * then `"common"`, for unknown printings.
 */
export function alphaClashPrintingEffectiveRarityCode(printingId: string): AltArtRarityCode {
  const info = getAlphaClashPrintingInfo(printingId);
  if (!info) return "common";
  return ALPHA_CLASH_RARITY_TO_CODE[info.rarity ?? ""] ?? "common";
}

/**
 * Display info for the platform atelier "acquire" modal: the card's name and
 * the free default printing's artwork, keyed by canonical id. Returns `null`
 * for an unknown canonical id.
 */
export function getAlphaClashCardDisplay(
  canonicalId: string,
): { name: string; imageUrl: string } | null {
  const entries = printingEntriesByCanonicalId.get(canonicalId);
  if (!entries || entries.length === 0) return null;
  return {
    name: printedCatalog.find((card) => card.id === canonicalId)?.name ?? canonicalId,
    imageUrl: entries[0]!.info.imageUrl,
  };
}
