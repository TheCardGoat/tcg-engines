import { describe, expect, it } from "vite-plus/test";

import {
  cards as scrapedCards,
  CYBERPUNK_CATALOG_ONLY_SLUGS,
  CYBERPUNK_LEGACY_ART_ID_TO_ART_ID,
  defaultCyberpunkPrintingId,
  getCyberpunkArtIdForPrinting,
  getCyberpunkFreeArtIdsForCanonical,
  getMergedCyberpunkCards,
  isCyberpunkAlternateArtId,
  isCyberpunkAlternateArtPrinting,
} from "../src/index.ts";

describe("Cyberpunk appearance catalog", () => {
  it("uses the first free printing in merged order only for playable canonicals", () => {
    for (const card of getMergedCyberpunkCards()) {
      const [freeArtId] = getCyberpunkFreeArtIdsForCanonical(card.canonicalId);
      const expected = card.printings.find((printing) => printing.artId === freeArtId);
      expect(expected, card.canonicalId).toBeDefined();
      expect(defaultCyberpunkPrintingId(card.canonicalId), card.canonicalId).toBe(expected?.id);
    }
    for (const slug of CYBERPUNK_CATALOG_ONLY_SLUGS) {
      expect(defaultCyberpunkPrintingId(slug), slug).toBeNull();
    }
  });

  it("maps every canonical printing to one reviewed appearance and keeps a free appearance", () => {
    const cards = [
      ...getMergedCyberpunkCards(),
      ...scrapedCards.filter((card) => CYBERPUNK_CATALOG_ONLY_SLUGS.has(card.slug)),
    ];
    const printings = cards.flatMap((card) => card.printings);

    expect(Object.keys(CYBERPUNK_LEGACY_ART_ID_TO_ART_ID).sort()).toEqual(
      printings.map((printing) => printing.id).sort(),
    );

    for (const card of cards) {
      const freeArtIds = getCyberpunkFreeArtIdsForCanonical(card.canonicalId);
      expect(freeArtIds).toHaveLength(1);
      expect(card.printings.some((printing) => printing.artId === freeArtIds[0])).toBe(true);
      expect(isCyberpunkAlternateArtId(freeArtIds[0]!)).toBe(false);

      for (const printing of card.printings) {
        expect(getCyberpunkArtIdForPrinting(printing.id)).toBe(printing.artId);
        expect(CYBERPUNK_LEGACY_ART_ID_TO_ART_ID[printing.id]).toBe(printing.artId);
        expect(isCyberpunkAlternateArtPrinting({ printingId: printing.id })).toBe(
          isCyberpunkAlternateArtId(printing.artId),
        );
      }
    }
  });

  it("shares art for equivalent beta and retail prints while keeping true variants distinct", () => {
    const dexterRetail = "e2f38541-ecc9-41dc-ae15-164171391bff";
    const dexterBeta = "f9c512f2-a41f-4114-9500-cee3f8d8cc35";
    expect(getCyberpunkArtIdForPrinting(dexterRetail)).toBe(dexterRetail);
    expect(getCyberpunkArtIdForPrinting(dexterBeta)).toBe(dexterRetail);

    const rebeccaBase = "71a35836-e604-4d98-ab56-58bfb4581033";
    const rebeccaVariant = "f625d2ac-3007-48f4-82b3-b521fc11a172";
    expect(getCyberpunkArtIdForPrinting(rebeccaBase)).toBe(rebeccaBase);
    expect(getCyberpunkArtIdForPrinting(rebeccaVariant)).toBe(rebeccaVariant);
    expect(isCyberpunkAlternateArtId(rebeccaBase)).toBe(false);
    expect(isCyberpunkAlternateArtId(rebeccaVariant)).toBe(true);
  });

  it("fails closed when asked to classify an unknown art identity", () => {
    expect(() => isCyberpunkAlternateArtId("missing-art-id")).toThrow(
      "Unknown Cyberpunk art identity missing-art-id",
    );
  });
});
