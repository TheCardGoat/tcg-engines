import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { liquidation } from "./liquidation.ts";
import { it, expect } from "vitest";

/** @covers b6BFtEqtQM-a1 */
for (const water of [8, 9, 10, 11])
  for (const ally of [true, false])
    it(`needs a unit at announcement and deals seven only at Deluge 10, water=${water}, ally=${ally}`, () => {
      const { game, p, q, pay, object, activateFor } = cardScenario(liquidation, {
        reserve: 3,
        zones: { hand: [liquidation], graveyard: [...copies(water, waterBarrier), blitzMage] },
        opponent: { field: [giantTortoise], graveyard: copies(10, waterBarrier) },
      });
      const hero = q.zone("field")[0]!,
        turtle = q.card(giantTortoise);
      for (const ids of [
        [],
        [hero.objectId, turtle.objectId],
        [p.zone("graveyard")[0]!.objectId],
      ]) {
        const before = game.state;
        expect(() =>
          p.activate(liquidation, { reservePayment: pay(2), targets: { "target-1": ids } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      activateFor(liquidation, 2, {
        targets: { "target-1": [ally ? turtle.objectId : hero.objectId] },
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(!ally && water >= 10 ? 7 : 0);
      expect(object(turtle).zone).toBe(ally && water >= 10 ? "graveyard" : "field");
    });
