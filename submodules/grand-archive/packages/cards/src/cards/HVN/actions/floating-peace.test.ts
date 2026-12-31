import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { companionFatestone } from "../../P25/items/companion-fatestone.ts";
import { lavaplumeFatestone } from "../../P25/items/lavaplume-fatestone.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { floatingPeace } from "./floating-peace.ts";
import { it, expect } from "vitest";

/** @covers 0s4xe169m2-a1 */
for (const count of [0, 1, 2])
  it(`counts only controlled Fatestones or Fatebound allies, including after transformation, count=${count}`, () => {
    const { p, game, object, pay } = cardScenario(floatingPeace, {
      name: "Guo Jia",
      reserve: 14,
      zones: {
        hand: [...copies(2, nascentBlast), floatingPeace],
        field: [giantTortoise, ...[lavaplumeFatestone, companionFatestone].slice(0, count)],
      },
      opponent: { field: [companionFatestone] },
    });
    const hero = p.zone("field")[0]!;
    for (const blast of p.cards(nascentBlast)) {
      p.activate(blast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
      passEffectsStack(game);
    }
    if (count === 2) {
      p.activateAbility(p.card(lavaplumeFatestone), "0w5xyjuczy-a3", { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(object(p.card(lavaplumeFatestone)).face).toBe("transformed");
    }
    p.activate(floatingPeace, { reservePayment: pay(3) });
    expect(object(hero).damage).toBe(6);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(5 - count);
  });
