/**
 * Reprint folding (rules 201.3 and 100.2a): cards with interchangeable names
 * are the same card for all game purposes, so a reprint under a new collector
 * number attaches to the canonical definition's `printings` list instead of
 * becoming a second definition. The canonical representative is the earliest
 * published printing; ties break on card id for determinism.
 */

import type { AcPrintedCard, AcPrinting } from "@tcg/alpha-clash-types";
import { type SourceCardRecord } from "./source.ts";
import { constructedName } from "@tcg/alpha-clash-types";
import { reviewedReprints } from "./refresh.ts";
import { parseRarity } from "./mapper.ts";

export interface PrintedCard {
  readonly card: AcPrintedCard;
  readonly record: SourceCardRecord;
  /** Publish timestamp of the printing's set; MAX_SAFE_INTEGER when unknown. */
  readonly publishedAt: number;
}

export interface FoldedCatalog {
  /** One printed record per unique English name, sorted by card id. */
  readonly canonical: AcPrintedCard[];
  /** Later printings folded into canonical `printings` lists. */
  readonly reprintCount: number;
  /** All physical printings across canonical cards (canonical included). */
  readonly printingCount: number;
}

export function foldReprints(printed: readonly PrintedCard[]): FoldedCatalog {
  const byName = new Map<string, PrintedCard[]>();
  for (const entry of printed) {
    const group = byName.get(entry.card.name);
    if (group === undefined) byName.set(entry.card.name, [entry]);
    else group.push(entry);
  }

  const canonical: AcPrintedCard[] = [];
  for (const group of byName.values()) {
    const ordered = [...group].sort(
      (left, right) =>
        left.publishedAt - right.publishedAt || left.card.id.localeCompare(right.card.id),
    );
    const head = ordered[0];
    if (head === undefined) continue;
    const printings: AcPrinting[] = [];
    for (const entry of ordered) {
      const collectorNumber = entry.record.number;
      if (collectorNumber === null) {
        throw new Error(`Mapped card ${entry.card.id} has no collector number`);
      }
      const rarity = parseRarity(entry.record.rarity);
      printings.push({
        id: entry.card.id,
        groupId: entry.record.groupId,
        setName: entry.record.setName,
        collectorNumber,
        rarity: rarity.kind === "ok" ? rarity.value : null,
        productId: entry.record.productId,
      });
    }
    // Every card needs its canonical product ID for artwork, even when it
    // has no reprints. Keep all printing provenance, canonical first.
    canonical.push({ ...head.card, printings });
  }

  // Fold only pairs explicitly matched to the physical faces. They can span
  // marketplaces with different titles or obsolete pre-release rules text.
  const cards = new Map(canonical.map((card) => [card.id, card]));
  for (const [owner, id, product] of reviewedReprints) {
    const variant = cards.get(id);
    if (!variant) continue;
    const original = cards.get(owner);
    if (
      !original ||
      constructedName(variant.name) !== constructedName(original.name) ||
      !variant.printings?.some((p) => p.id === id && p.productId === product)
    )
      throw new Error(`Review reprint ${id} before merging it with ${owner}`);
    cards.set(owner, {
      ...original,
      name: constructedName(original.name),
      printings: [...(original.printings ?? []), ...variant.printings],
    });
    cards.delete(id);
  }
  const unique = [...cards.values()].sort((left, right) => left.id.localeCompare(right.id));
  return {
    canonical: unique,
    reprintCount: printed.length - unique.length,
    printingCount: printed.length,
  };
}
