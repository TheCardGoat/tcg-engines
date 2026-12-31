import { pantheon } from "../../../testing/pantheon.ts";
import { cheapSword } from "../tokens/cheap-sword.ts";
import { altruisticBlacksmith } from "./altruistic-blacksmith.ts";
import { it, expect } from "vitest";

/** @covers Pd4hj3sveV-a2 */
for (const matching of [true, false])
  for (const four of [true, false])
    it(`gains Favor on class entry, class=${matching}, four players=${four}`, () => {
      const { game, p, players, object, pay, pass, hasFavor } = pantheon(altruisticBlacksmith, {
        matching,
        reserve: 3,
        zones: { hand: [altruisticBlacksmith] },
        fourth: four ? {} : undefined,
        definitions: [cheapSword],
      });
      expect(hasFavor()).toBe(false);
      p.activate(altruisticBlacksmith, { reservePayment: pay(3) });
      expect(hasFavor()).toBe(false);
      pass();
      expect(object(p.card(altruisticBlacksmith)).zone).toBe("field");
      expect(game.state.decision).toBeNull();
      for (const actor of players) {
        expect(hasFavor(actor)).toBe(actor.id === p.id && matching);
        const swords = actor.cards(cheapSword, { zone: "field" });
        expect(swords).toHaveLength(Number(matching));
        if (matching)
          expect(object(swords[0]!)).toMatchObject({ controllerId: actor.id, isToken: true });
      }
    });
