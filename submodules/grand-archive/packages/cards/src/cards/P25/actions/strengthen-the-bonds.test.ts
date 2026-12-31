import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { companionFatestone } from "../items/companion-fatestone.ts";
import { idleFatestone } from "../../HVN/items/idle-fatestone.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lavaplumeFatestone } from "../items/lavaplume-fatestone.ts";
import { strengthenTheBonds } from "./strengthen-the-bonds.ts";
import { it, expect } from "vitest";

/** @covers 0v893yn5iq-a1 */
for (const count of [0, 1, 2])
  it(`buffs up to two distinct Fatestones and Fatebound allies, count=${count}`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(strengthenTheBonds, {
      name: "Guo Jia",
      reserve: 6,
      zones: { hand: [strengthenTheBonds], field: [lavaplumeFatestone, giantTortoise] },
      opponent: { field: [idleFatestone, companionFatestone] },
    });
    const ally = p.card(lavaplumeFatestone),
      stone = q.card(idleFatestone);
    p.activateAbility(ally, "0w5xyjuczy-a3", { reservePayment: pay(4) });
    passEffectsStack(game);
    const cast = (items: (typeof ally)[]) =>
      p.activate(strengthenTheBonds, {
        reservePayment: pay(2),
        targets: { "target-1": items.map((c) => c.objectId) },
      });
    for (const bad of [
      [ally, ally],
      [ally, stone, q.card(companionFatestone)],
      [p.card(giantTortoise)],
    ])
      expect(() => cast(bad)).toThrow();
    cast([ally, stone].slice(0, count));
    passEffectsStack(game);
    expect(object(ally).counters.buff ?? 0).toBe(Number(count > 0));
    expect(stat(ally, "life")).toBe(2 + Number(count > 0));
    expect(object(stone).counters.buff ?? 0).toBe(Number(count > 1));
    expect(stat(stone, "life")).toBeUndefined();
  });
