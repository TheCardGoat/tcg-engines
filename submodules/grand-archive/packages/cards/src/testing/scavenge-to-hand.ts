import type { GrandArchiveTestCardDefinition as Card } from "@tcg/grand-archive-engine/testing";
import { expect, it } from "vitest";
import { cardScenario, copies, resumeScenario } from "./card-scenario.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { passEffectsStack } from "./decisions.ts";

/** Scavenge 1. The unseen suffix stays in order. Only the revealed misses are randomized. */
export function proveScavengeToHand(
  card: Card,
  limit: number,
  hit: Card,
  miss: Card,
  championName?: string,
) {
  for (const position of [1, limit, limit + 1, "short"] as const) {
    it(`stops at the first qualifying card, position=${position}, limit=${limit}`, () => {
      const deck =
        position === "short"
          ? copies(3, miss)
          : [...copies(position - 1, miss), hit, hit, ...copies(3, miss)];
      const { game, p, activateFor } = cardScenario(
        card,
        championName
          ? {
              phase: "materialize",
              champion: lineageTestChampion(championName, 0),
              lineage: [lineageTestChampion(championName, 1)],
              zones: { "material-deck": [card], memory: copies(2), "main-deck": deck },
            }
          : { reserve: 3, zones: { hand: [card], "main-deck": deck } },
      );
      const before = p.zone("main-deck");
      if (championName) p.materialize(card);
      else activateFor(card, 2);
      expect(p.zone("main-deck")).toEqual(before);
      const initialHand = p.zone("hand");
      const restored = resumeScenario(game);
      passEffectsStack(game);
      passEffectsStack(restored.game);
      const found = position !== "short" && position <= limit;
      const revealed = found ? position : Math.min(limit, before.length);
      const original = before.slice(revealed),
        rest = before.slice(0, revealed - Number(found));
      expect(p.zone("hand")).toEqual(found ? [...initialHand, before[revealed - 1]] : initialHand);
      const current = p.zone("main-deck");
      expect(current).toHaveLength(before.length - Number(found));
      expect(current.slice(0, original.length)).toEqual(original);
      expect(current.slice(original.length)).toEqual(expect.arrayContaining(rest));
      expect(restored.p.zone("main-deck")).toEqual(current);
      expect(restored.p.zone("hand")).toEqual(p.zone("hand"));
    });
  }
}
