import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { rootsOfTomorrow } from "../../RDO/actions/roots-of-tomorrow.ts";
import { describe, it, expect } from "vitest";
import { naturalOrder } from "./natural-order.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers ny1te7hcjm-a1 */
describe("naturalOrder — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: naturalOrder, printedCost: 10 });
});

/** @covers ny1te7hcjm-a2 */
for (const count of [0, 2])
  it(`orders the full hand and memory first, then retrieves ${count} preserved cards`, () => {
    const { game, p, object, pay } = cardScenario(naturalOrder, {
      matching: false,
      reserve: 13,
      zones: {
        hand: [naturalOrder, ...copies(count, rootsOfTomorrow)],
        memory: copies(2),
        "material-deck": [trainingSword],
        "main-deck": copies(10, blitzMage),
      },
    });
    const preserved = [];
    for (const root of p.cards(rootsOfTomorrow)) {
      preserved.push(p.zone("main-deck")[0]!);
      p.activate(root, { reservePayment: pay(1) });
      passEffectsStack(game);
    }
    const deck = p.zone("main-deck");
    for (const ref of preserved) expect(object(ref).states.has("preserved")).toBe(true);
    p.activate(naturalOrder, { reservePayment: pay(10) });
    const order = [...p.zone("hand"), ...p.zone("memory")].reverse();
    passEffectsStack(game);
    const ids = order.map((c) => c.objectId);
    expect(() => answerDecision(game, "resolve-effect-choice", ids.slice(1))).toThrow();
    answerDecision(game, "resolve-effect-choice", ids);
    passEffectsStack(game);
    expect(p.zone("hand")).toEqual([]);
    expect(p.zone("main-deck")).toEqual([...deck, ...order]);
    expect(p.zone("material-deck")).toEqual([p.card(trainingSword)]);
    expect(p.zone("memory")).toHaveLength(count);
    for (const ref of preserved) {
      expect(object(ref).zone).toBe("memory");
      expect(object(ref).states.has("preserved")).toBe(false);
    }
  });
