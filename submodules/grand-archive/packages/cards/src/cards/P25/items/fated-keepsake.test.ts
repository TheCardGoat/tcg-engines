import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { companionFatestone } from "./companion-fatestone.ts";
import { idleFatestone } from "../../HVN/items/idle-fatestone.ts";
import { lavaplumeFatestone } from "./lavaplume-fatestone.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { fatedKeepsake } from "./fated-keepsake.ts";

/** @covers vi1uyifw6s-a1 */
describe("Fated Keepsake — entry draw", () => {
  proveOnEnterDraw({
    card: fatedKeepsake,
    abilityId: "vi1uyifw6s-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

/** @covers vi1uyifw6s-a2 */
for (const count of [2, 3])
  for (const amount of [6, 7, 9])
    for (const name of ["Guo Jia", "Other"])
      it(`limits a large hit to six only for Guo Jia and three objects, ${name}, objects=${count}, amount=${amount}`, () => {
        const hit = entryConditionResponse("hit", {
          kind: "deal-damage",
          recipient: { kind: "champion", player: "controller" },
          source: { kind: "source" },
          amount,
        });
        const { p, game, object, pay } = cardScenario(fatedKeepsake, {
          name,
          reserve: 4,
          zones: {
            field: [fatedKeepsake, lavaplumeFatestone, ...copies(count - 1, idleFatestone)],
            hand: [hit],
          },
          opponent: { field: [companionFatestone] },
        });
        if (name === "Guo Jia") {
          p.activateAbility(lavaplumeFatestone, "0w5xyjuczy-a3", { reservePayment: pay(4) });
          passEffectsStack(game);
        }
        p.activate(hit);
        passEffectsStack(game);
        expect(object(p.zone("field")[0]!).damage).toBe(
          name === "Guo Jia" && count === 3 ? 6 : amount,
        );
      });
