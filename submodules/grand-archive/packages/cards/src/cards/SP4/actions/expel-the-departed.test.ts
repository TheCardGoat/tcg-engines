import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { bygoneDays } from "../../PRD/phantasias/bygone-days.ts";
import { companionFatestone } from "../../P25/items/companion-fatestone.ts";
import { idleFatestone } from "../../HVN/items/idle-fatestone.ts";
import { lavaplumeFatestone } from "../../P25/items/lavaplume-fatestone.ts";
import { describe, it, expect } from "vitest";
import { expelTheDeparted } from "./expel-the-departed.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers 9wxcgpy069-a1 */
describe("expelTheDeparted — level discount", () => {
  proveLevelActivationDiscount({
    card: expelTheDeparted,
    discount: 1,
    threshold: 2,
    classBonus: false,
    preparation: "ordinary",
  });
});

/** @covers 9wxcgpy069-a2 */
for (const count of [1, 2])
  for (const destroy of [false, true])
    it(`draws for two controlled objects even without a target, count=${count}, destroy=${destroy}`, () => {
      const { p, q, game, object, pay } = cardScenario(expelTheDeparted, {
        name: "Guo Jia",
        reserve: 7,
        zones: {
          field: [lavaplumeFatestone, idleFatestone].slice(0, count),
          hand: [expelTheDeparted],
          "main-deck": copies(4),
        },
        opponent: { field: [companionFatestone, bygoneDays] },
      });
      const ally = p.card(lavaplumeFatestone),
        phantasia = q.card(bygoneDays),
        top = p.zone("main-deck")[0]!;
      p.activateAbility(ally, "0w5xyjuczy-a3", { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(() =>
        p.activate(expelTheDeparted, {
          reservePayment: pay(3),
          targets: { "target-1": [ally.objectId] },
        }),
      ).toThrow();
      p.activate(expelTheDeparted, {
        reservePayment: pay(3),
        targets: { "target-1": destroy ? [phantasia.objectId] : [] },
      });
      passEffectsStack(game);
      expect(object(phantasia).zone).toBe(destroy ? "graveyard" : "field");
      expect(object(top).zone).toBe(count === 2 ? "hand" : "main-deck");
    });
