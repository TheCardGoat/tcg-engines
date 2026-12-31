import { describe, expect, it } from "vite-plus/test";
import files from "../src/project-images.generated.json" with { type: "json" };

import {
  cards,
  getMergedCyberpunkCards,
  getCyberpunkPrintingInfo,
  getCyberpunkPrintingImageUrl,
  getMergedCyberpunkCardsById,
  CYBERPUNK_CATALOG_ONLY_SLUGS,
  RUNTIME_SET_CODES,
} from "../src/index.ts";

const CARD_IMAGE_BASE_URL = "https://cdn.tcg.online/public/cyberpunk/cards/";

describe("printings integrity", () => {
  it("owns each printing id exactly once across the merged pool", () => {
    const ownerByPrintingId = new Map<string, string>();
    const conflicts: string[] = [];
    for (const card of getMergedCyberpunkCards()) {
      for (const printing of card.printings) {
        const owner = ownerByPrintingId.get(printing.id);
        if (owner && owner !== card.slug) {
          conflicts.push(`${printing.id}: ${owner} vs ${card.slug}`);
        }
        ownerByPrintingId.set(printing.id, card.slug);
      }
    }
    expect(conflicts).toEqual([]);
  });

  it("preserves every runtime-set raw printing on its canonical card", () => {
    const runtimeSetCodes = new Set<string>(RUNTIME_SET_CODES);
    const bySlug = new Map(getMergedCyberpunkCards().map((card) => [card.slug, card]));
    const missing: string[] = [];
    for (const raw of cards.filter(
      (card) => runtimeSetCodes.has(card.set.code) && !CYBERPUNK_CATALOG_ONLY_SLUGS.has(card.slug),
    )) {
      const canonical = bySlug.get(raw.slug);
      if (!canonical) {
        missing.push(`${raw.set.code}:${raw.slug} has no canonical card`);
        continue;
      }
      for (const printing of raw.printings) {
        if (!canonical.printings.some((candidate) => candidate.id === printing.id)) {
          missing.push(`${raw.slug} is missing printing ${printing.id} (${printing.setCode})`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("resolves every printing id through the merged lookup to its owning card", () => {
    for (const card of getMergedCyberpunkCards()) {
      for (const printing of card.printings) {
        expect(getMergedCyberpunkCardsById().get(printing.id)?.slug).toBe(card.slug);
      }
    }
  });

  it("uses only inventoried images for the selected printing and all art choices", () => {
    const urls = new Set(files.map((key) => CARD_IMAGE_BASE_URL + key));
    const native = new Map(
      cards.flatMap((card) => card.printings.map((p) => [p.id, p.imageUrl] as const)),
    );
    for (const card of getMergedCyberpunkCards()) {
      for (const printing of card.printings) {
        const original = native.get(printing.id);
        expect(original, printing.id).toBeTruthy();
        const expected = original && urls.has(original) ? original : "";
        expect(printing.imageUrl, printing.id).toBe(expected);
        expect(getCyberpunkPrintingInfo(printing.id)?.imageUrl, printing.id).toBe(expected);
      }
      const selected = card.printings.find((p) => p.id === card.selectedPrintingId);
      expect(card.imageUrl, card.slug).toBe(selected?.imageUrl);
    }
    expect(getCyberpunkPrintingImageUrl("PRM01", "unlisted")).toBe("");
  });
});
