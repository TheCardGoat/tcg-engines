import { pantheon } from "../../../testing/pantheon.ts";
import { cheerfulSlime } from "./cheerful-slime.ts";
import { it, expect } from "vitest";

/** @covers OUqX2BBcGv-a1 */
for (const matching of [true, false])
  for (const four of [true, false])
    it(`gains Favor on class entry, class=${matching}, four players=${four}`, () => {
      const { game, p, players, object, pay, pass, hasFavor } = pantheon(cheerfulSlime, {
        matching,
        reserve: 3,
        zones: { hand: [cheerfulSlime] },
        fourth: four ? {} : undefined,
      });
      expect(hasFavor()).toBe(false);
      p.activate(cheerfulSlime, { reservePayment: pay(3) });
      expect(hasFavor()).toBe(false);
      pass();
      expect(object(p.card(cheerfulSlime)).zone).toBe("field");
      expect(game.state.decision).toBeNull();
      for (const actor of players) {
        expect(hasFavor(actor)).toBe(actor.id === p.id && matching);
      }
    });
