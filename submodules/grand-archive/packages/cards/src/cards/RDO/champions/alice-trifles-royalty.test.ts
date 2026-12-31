import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { weissBishop } from "../../PTM/allies/weiss-bishop.ts";
import { pawnPiece } from "../../PTM/tokens/pawn-piece.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { aliceTriflesRoyalty } from "./alice-trifles-royalty.ts";

/** @covers tzV8YfYdHg-a2 */
describe("Alice, Trifle's Royalty — Lineage restriction", () => {
  proveChampionLineage({
    card: aliceTriflesRoyalty,
    lineageName: "Alice",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers tzV8YfYdHg-a1 */
/** @covers tzV8YfYdHg-a3 */
for (const n of [0, 1, 2, 3, 4])
  for (const short of [false, true]) {
    const cost = Math.max(0, 3 - n);
    if (!cost && short) continue;
    it(`pays for friendly Chessmen and counts the new Pawn for the draw, chessmen=${n}, short=${short}`, () => {
      const { game, p, object } = cardScenario(aliceTriflesRoyalty, {
        phase: "materialize",
        champion: lineageTestChampion("Alice", 0),
        lineage: [
          lineageTestChampion("Alice", 1),
          enableAllTestElements(lineageTestChampion("Alice", 2)),
        ],
        definitions: [pawnPiece],
        zones: {
          field: [giantTortoise, ...copies(n, weissBishop)],
          "material-deck": [aliceTriflesRoyalty],
          memory: copies(cost - Number(short)),
          "main-deck": copies(4),
        },
        opponent: { field: [weissBishop] },
      });
      const draw = p.zone("main-deck")[0]!;
      if (short) {
        const before = game.state;
        expect(() => p.materialize(aliceTriflesRoyalty)).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      p.materialize(aliceTriflesRoyalty);
      expect(p.zone("memory")).toHaveLength(0);
      passEffectsStack(game);
      advanceToPhase(game, p.id, "recollection");
      passEffectsStack(game);
      expect(p.cards(pawnPiece, { zone: "field" })).toHaveLength(1);
      expect(object(draw).zone).toBe(n >= 2 ? "memory" : "main-deck");
    });
  }
