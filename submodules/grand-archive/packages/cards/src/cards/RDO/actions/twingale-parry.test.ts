import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { steelHalberd } from "../../P24/weapons/steel-halberd.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { twingaleParry } from "./twingale-parry.ts";
import { proveUnitDamagePrevention } from "../../../testing/unit-damage-prevention.ts";

/** @covers V8XBfRpDRJ-a1 */
describe("twingaleParry prevention", () => {
  proveUnitDamagePrevention({ card: twingaleParry, cost: 2, capacity: 2, combatOnly: true });
});

/** @covers V8XBfRpDRJ-a2 */
for (const matching of [true, false])
  for (const sword of [true, false])
    it(`requires a matching class and a controlled Sword only for Ephemerate, class=${matching}, Sword=${sword}`, () => {
      const { p, game, object, pay, activateFor } = cardScenario(twingaleParry, {
        matching,
        reserve: 3,
        zones: {
          hand: [twingaleParry],
          "main-deck": copies(2),
          field: [sword ? trainingSword : steelHalberd],
        },
        opponent: { "main-deck": copies(2), field: [trainingSword] },
      });
      const card = p.card(twingaleParry),
        hero = p.zone("field")[0]!,
        targets = { "target-1": [hero.objectId] };
      activateFor(card, 2, { targets });
      passEffectsStack(game);
      expect(object(card).zone).toBe("graveyard");
      const options = { activationMethod: "ephemerate" as const, targets };
      advanceToMain(game, p.id, game.state.turn.number);
      if (sword && matching) {
        activateFor(card, 2, options);
        expect(object(card).states.has("ephemeral")).toBe(true);
        passEffectsStack(game);
        expect(object(card).zone).toBe("banishment");
      } else {
        const before = game.state;
        expect(() => p.activate(card, { ...options, reservePayment: pay(2) })).toThrow();
        expect(game.state).toEqual(before);
      }
    });
