import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { genuflectingExecution } from "./genuflecting-execution.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers iqzaNLhqk4-a1 */
describe("genuflectingExecution — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: genuflectingExecution, printedCost: 7 });
});

/** @covers iqzaNLhqk4-a2 */
for (const count of [0, 1, 2])
  it(`destroys ${count} chosen rested allies across controllers`, () => {
    const rest = entryConditionResponse("kneel", {
      kind: "rest",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          filter: {
            kind: "any",
            filters: [
              { kind: "type", oneOf: ["WEAPON"] },
              { kind: "element", oneOf: ["WATER"] },
            ],
          },
        },
      },
    });
    const { game, p, q, pay, object } = cardScenario(genuflectingExecution, {
      reserve: 7,
      zones: {
        hand: [rest, genuflectingExecution],
        field: [giantTortoise, trainingSword, blitzMage],
      },
      opponent: { field: [giantTortoise, giantTortoise] },
    });
    const allies = [p.card(giantTortoise), ...q.cards(giantTortoise)];
    p.activate(rest);
    passEffectsStack(game);
    const cast = (targets: typeof allies) =>
      p.activate(genuflectingExecution, {
        targets: { "target-1": targets.map((c) => c.objectId) },
        reservePayment: pay(7),
      });
    for (const bad of [
      [p.card(trainingSword)],
      [p.card(blitzMage)],
      allies,
      [allies[0]!, allies[0]!],
    ])
      expect(() => cast(bad)).toThrow();
    cast(allies.slice(0, count));
    expect(object(allies[0]!).zone).toBe("field");
    passEffectsStack(game);
    expect(allies.map((c) => object(c).zone)).toEqual(
      allies.map((_, i) => (i < count ? "graveyard" : "field")),
    );
  });
