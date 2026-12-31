import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { describe, it, expect } from "vitest";
import { twilightSlime } from "./twilight-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers 62u1231c0z-a1 */
describe("Twilight Slime Pride", () => {
  provePrideAlly({ card: twilightSlime, power: 1, pride: 3 });
});

/** @covers 62u1231c0z-a2 */
for (const matching of [true, false])
  it(`protects the friendly champion and other Slimes, excluding itself and ordinary units, class=${matching}`, () => {
    const { p, q, game, object, pay } = cardScenario(twilightSlime, {
      reserve: 1,
      matching,
      zones: { field: [twilightSlime, blueSlime, giantTortoise], hand: [flickeringCinder] },
      opponent: { field: [blueSlime] },
    });
    const hero = p.zone("field")[0]!,
      other = p.card(blueSlime),
      source = p.card(twilightSlime);
    const shroud = (ref: typeof hero) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "spellshroud",
      );
    expect([hero, other, source, p.card(giantTortoise), q.card(blueSlime)].map(shroud)).toEqual([
      matching,
      matching,
      false,
      false,
      false,
    ]);
    const spell = (ref: typeof hero) =>
      p.activate(flickeringCinder, {
        reservePayment: pay(1),
        targets: { "target-1": [ref.objectId] },
      });
    if (matching) {
      expect(() => spell(hero)).toThrow();
      expect(() => spell(other)).toThrow();
    }
    const chosen = matching ? source : other;
    spell(chosen);
    passEffectsStack(game);
    expect(game.markedDamage(chosen.objectId)).toBe(1);
  });
