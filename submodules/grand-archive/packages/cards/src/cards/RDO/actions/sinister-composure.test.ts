import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { speedPotion } from "../items/speed-potion.ts";
import { describe, it, expect } from "vitest";
import { sinisterComposure } from "./sinister-composure.ts";
import { proveDrawAndPrepare } from "../../../testing/draw-and-prepare.ts";

/** @covers IcxG2jsqmu-a1 */
describe("sinisterComposure draw and preparation", () => {
  proveDrawAndPrepare(sinisterComposure, 2, 1, "none");
});

/** @covers IcxG2jsqmu-a2 */
for (const tristan of [true, false])
  for (const agility of [true, false])
    it(`draws once and adds four preparation only with both conditions, Tristan=${tristan}, agility=${agility}`, () => {
      const { game, p, object, pay } = cardScenario(sinisterComposure, {
        name: tristan ? "Tristan" : "Other",
        reserve: 2,
        zones: { field: [speedPotion], hand: [sinisterComposure], "main-deck": copies(2) },
      });
      const hero = p.zone("field")[0]!,
        top = p.zone("main-deck")[0]!;
      if (agility) {
        p.activateAbility(speedPotion, "0Z1r8GC8a8-a3");
        passEffectsStack(game);
      }
      p.activate(sinisterComposure, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(top).zone).toBe("hand");
      expect(object(hero).counters.preparation).toBe(tristan && agility ? 4 : 1);
    });
