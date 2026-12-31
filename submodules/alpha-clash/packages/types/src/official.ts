/**
 * Official card-data ingestion model.
 *
 * The ingestion tool (`tools/import-card-data`) maps TCGplayer product data
 * (re-published by TCGCSV) into printed records: names, printed text, costs,
 * stats, and printings, with provenance. It never generates behavior — every
 * card's abilities/effects are hand-authored in `packages/cards/src/cards`
 * as executable specifications. Products that do not yet fit the typed
 * printed model keep their printed data verbatim as unauthored records so
 * hand authoring can proceed from evidence; nothing is dropped.
 */

import type { AcPrinting } from "./card.ts";

/**
 * A published product that does not yet have a hand-authored card definition.
 * Printed data is kept verbatim; when its characteristics are modeled and an
 * authored module is written, the product graduates into a printed record.
 */
export interface AcUnauthoredCard {
  /** Canonical id derived from the collector number, when it parses. */
  readonly id: string | null;
  readonly name: string;
  /** Raw published card type (e.g. "Clash Card - Alpha"); empty when absent. */
  readonly printedCardType: string;
  /** Printed rules text, verbatim; empty for cards without rules text. */
  readonly text: string;
  readonly printings: readonly AcPrinting[];
}

/** Provenance and accounting for one generated printed catalog. */
export interface AcOfficialSourceMeta {
  readonly provider: "tcgcsv";
  readonly categoryId: number;
  readonly fetchedAt: string;
  readonly setCount: number;
  readonly productCount: number;
  readonly skippedNonCardCount: number;
  readonly variantCount: number;
  /** Canonical printed records: one per unique English name (rule 201.3). */
  readonly printedCount: number;
  /**
   * Later printings of already-canonical cards (reprints under a new
   * collector number) folded into their canonical record's `printings`.
   */
  readonly reprintCount: number;
  /** Total physical printings across canonical cards: printedCount + reprintCount. */
  readonly printingCount: number;
  /** Products with printed data but no hand-authored definition yet. */
  readonly unauthoredCount: number;
  /** Printed cards curated from publisher-linked card faces outside TCGCSV. */
  readonly supplementalPrintedCount?: number;
}

/**
 * Curated printed Health values for Contenders, keyed by canonical collector
 * number in lowercase (e.g. `"ac1-047": 30`). TCGplayer product data does not
 * carry Contender Health; these values are maintained by hand from the printed
 * cards. Contenders without an override stay unauthored until one exists.
 */
export type ContenderHealthOverrides = Readonly<Record<string, number>>;
