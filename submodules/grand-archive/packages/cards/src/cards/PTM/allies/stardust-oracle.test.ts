import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aetherialProjection } from "../phantasias/aetherial-projection.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { stardustOracle } from "./stardust-oracle.ts";
import { proveClassPhaseSummon } from "../../../testing/class-phase-summon.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";

/** @covers EPy8OUmPxa-a1 */
describe("Stardust Oracle — Imbue keyword", () => {
  proveImbueKeyword({
    card: stardustOracle,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers EPy8OUmPxa-a3 */
describe("stardustOracle phase summon", () =>
  proveClassPhaseSummon(stardustOracle, astralShard, "end", false));

/** @covers EPy8OUmPxa-a2 */
for (const reveal of [true, false])
  for (const amount of [1, 2])
    it(`can be attacked unless the payment imbued it, Astra=${amount}, reveal=${reveal}`, () => {
      const { game, p, q, source, imbued, object } = playImbueEntry(
        stardustOracle,
        aetherialProjection,
        2,
        amount,
        reveal,
        {
          matching: false,
          zones: { "main-deck": copies(3) },
          opponent: { field: [giantTortoise], "main-deck": copies(3) },
        },
      );
      expect(imbued).toBe(reveal && amount === 2);
      advanceToMain(game, q.id);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === "stealth",
        ),
      ).toBe(imbued);
      if (imbued) expect(() => q.declareAttack(giantTortoise, source)).toThrow();
      q.declareAttack(giantTortoise, imbued ? p.zone("field")[0]! : source);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(source.objectId)).toBe(imbued ? 0 : 1);
    });
