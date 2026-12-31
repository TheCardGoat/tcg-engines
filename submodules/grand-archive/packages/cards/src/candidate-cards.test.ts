import { describe, expect, it } from "vitest";
import { createGrandArchiveMatchProgram } from "@tcg/grand-archive-engine/testing";
import { grandArchiveCardsByCanonicalId } from "./generated/grand-archive-card-registry.ts";
import * as candidates from "./testing/generated/candidate-cards.ts";
import * as reviewSet from "./testing/review-set.ts";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { readFileSync } from "node:fs";

const review: {
  summary: { newCards: number };
  pending: { newCard: boolean; id: string; unparsed: string[] }[];
} = JSON.parse(
  readFileSync(new URL("../../../tools/catalog/candidates/review.json", import.meta.url), "utf8"),
);

describe("Grand Archive candidate review", () => {
  it("keeps all pending definitions out of the released registry and only admits fully parsed cards to test matches", () => {
    const cards: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>[] = Object.values(candidates);
    const pending = review.pending.filter((row) => row.newCard);
    expect(cards.map((card) => card.canonicalId).sort()).toEqual(
      pending.map((row) => row.id).sort(),
    );
    expect(review.summary.newCards).toBe(cards.length);
    for (const card of cards) {
      expect(grandArchiveCardsByCanonicalId.has(card.canonicalId)).toBe(false);
      const entry = pending.find((row) => row.id === card.canonicalId)!;
      const admit = () => createGrandArchiveMatchProgram([card]);
      if (entry.unparsed.length)
        expect(admit).toThrow(`non-executable ability ${entry.unparsed[0]}`);
      else expect(admit).not.toThrow();
    }
  });
  it("uses the released modules after promotion without exposing any pending card in a match registry", () => {
    const active = new Map(grandArchiveCardsByCanonicalId);
    const drafts = new Map(
      Object.values<GrandArchiveAnyCard<GrandArchiveAbilityDefinition>>(candidates).map((card) => [
        card.canonicalId,
        card,
      ]),
    );
    for (const card of Object.values(reviewSet)) {
      expect(card).toBe(active.get(card.canonicalId) ?? drafts.get(card.canonicalId));
      active.delete(card.canonicalId);
      drafts.delete(card.canonicalId);
    }
    expect(active.size).toBe(0);
    expect(drafts.size).toBe(0);
  });
  it("represents the Unlockable supertype, Aria cost, and the Song deck unlock separately", () => {
    expect(reviewSet.skywardRequiem.layout).toMatchObject({
      kind: "single-faced",
      face: {
        cost: { kind: "aria", amount: 1 },
        typeLine: { supertypes: ["UNLOCKABLE"], types: ["ACTION"] },
      },
    });
    expect(candidates.casellaVolantSongstress.layout).toMatchObject({
      kind: "single-faced",
      face: {
        abilities: expect.arrayContaining([
          expect.objectContaining({
            kind: "game-setup",
            rule: { kind: "unlock-deck", zone: "song-deck" },
          }),
        ]),
      },
    });
  });
});
