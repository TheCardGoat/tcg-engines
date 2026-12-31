import { directionTriggerFixture } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { meirenOfVerdancy } from "./meiren-of-verdancy.ts";

/** @covers y46R5C190v-a2 */
describe("Meiren of Verdancy — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: meirenOfVerdancy });
});

/** @covers y46R5C190v-a1 */
for (const bonus of [true, false])
  for (const fromEast of [true, false])
    it(`recovers up to four on East to South, Kongming=${bonus}, East=${fromEast}`, () => {
      const { game, p, pay, object, champion, changeDirection } = directionTriggerFixture(
        { hand: copies(2, nascentBlast), field: [meirenOfVerdancy] },
        bonus,
      );
      const hero = p.card(champion);
      for (const spell of p.cards(nascentBlast)) {
        p.activate(spell, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
        passEffectsStack(game);
      }
      if (fromEast) {
        changeDirection("east");
        passEffectsStack(game);
      }
      expect(object(hero).damage).toBe(6);
      changeDirection("south");
      passEffectsStack(game);
      expect(object(hero).damage).toBe(bonus && fromEast ? 2 : 6);
    });
