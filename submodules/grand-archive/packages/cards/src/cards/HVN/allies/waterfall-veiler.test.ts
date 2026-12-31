import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { waterfallVeiler } from "./waterfall-veiler.ts";
import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";

/** @covers x6jo8zxhl9-a1 */
describe("waterfallVeiler — Class Bonus Stealth", () => {
  proveClassBonusStealth(waterfallVeiler);
});

/** @covers x6jo8zxhl9-a2 */
for (const champion of [true, false])
  for (const size of [2, 6])
    it(`mills only the hit champion's deck, champion=${champion}, size=${size}`, () => {
      const { p, q, game } = cardScenario(waterfallVeiler, {
        zones: { field: [waterfallVeiler], "main-deck": copies(6) },
        opponent: { field: [giantTortoise], "main-deck": copies(size) },
      });
      const deck = q.zone("main-deck"),
        foe = champion ? q.zone("field")[0]! : q.card(giantTortoise);
      p.declareAttack(p.card(waterfallVeiler), foe);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(1);
      expect(q.zone("main-deck")).toEqual(deck.slice(champion ? 4 : 0));
      expect(q.zone("graveyard")).toEqual(expect.arrayContaining(deck.slice(0, champion ? 4 : 0)));
      expect(p.zone("main-deck")).toHaveLength(6);
    });
