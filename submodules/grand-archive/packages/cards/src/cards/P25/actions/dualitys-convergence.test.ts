import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { inertSword } from "../../DTR/weapons/inert-sword.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { dualitysConvergence } from "./dualitys-convergence.ts";
import { proveChampionActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers qtjphZSiO6-a1 */
describe("dualitysConvergence — named champion discount", () => {
  proveChampionActivationDiscount({
    card: dualitysConvergence,
    discount: 2,
    lineageName: "Merlin",
  });
});

/** @covers qtjphZSiO6-a2 */
for (const [own, opposing] of [
  [0, 0],
  [1, 0],
  [0, 2],
  [2, 1],
] as const)
  it(`creates only token Distortions, one for each original eligible regalia on either side, ${own} / ${opposing}`, () => {
    const field = (n: number) => [...copies(n, trainingSword), inertSword, woodlandSquirrels];
    const { game, p, q, object, activateFor } = cardScenario(dualitysConvergence, {
      name: "Merlin",
      reserve: 7,
      zones: { hand: [dualitysConvergence, dualitysConvergence], field: field(own) },
      opponent: { field: field(opposing) },
    });
    for (const round of [1, 2]) {
      activateFor(p.cards(dualitysConvergence, { zone: "hand" })[0]!, 3);
      passEffectsStack(game);
      for (const [owner, n] of [
        [p, own],
        [q, opposing],
      ] as const) {
        const tokens = owner.zone("field").filter((ref) => object(ref).isToken);
        expect(tokens).toHaveLength(n * round);
        const swords = owner.cards(trainingSword, { zone: "field" });
        expect(swords).toHaveLength(n * (round + 1));
        for (const sword of swords) {
          const instance = object(sword);
          const ch = deriveGrandArchiveCharacteristics(instance, {
            program: game.program,
            state: game.state,
            controllerId: owner.id,
            bindings: {},
          });
          expect(ch.subtypes.includes("DISTORTION")).toBe(instance.isToken);
          expect(ch.subtypes).toContain("SWORD");
          expect(ch.supertypes).toContain("REGALIA");
          expect(instance.counters.durability).toBe(2);
          expect(instance.controllerId).toBe(owner.id);
        }
      }
    }
  });
