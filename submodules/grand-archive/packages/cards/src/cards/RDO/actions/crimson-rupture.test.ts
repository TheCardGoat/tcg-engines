import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { crimsonRupture } from "./crimson-rupture.ts";
import { proveDestructionAction } from "../../../testing/destruction-action.ts";

/** @covers qeZRvGbXkF-a2 */
describe("Crimson Rupture — destruction", () => {
  proveDestructionAction({ card: crimsonRupture, kind: "equipment", mode: "single" });
});

/** @covers qeZRvGbXkF-a1 */
for (const amount of [0, 19, 20, 21])
  it(`applies the 20-damage discount at activation, damage=${amount}`, () => {
    const setup = entryConditionResponse("damage-for-rupture", {
      kind: "deal-damage",
      source: { kind: "source" },
      recipient: { kind: "champion", player: "controller" },
      amount,
      preventable: false,
    });
    const { game, p, q, object, activateFor } = cardScenario(crimsonRupture, {
      life: 30,
      reserve: 4,
      zones: { hand: [crimsonRupture, setup] },
      opponent: { field: [trainingSword] },
    });
    const sword = q.card(trainingSword);
    if (amount) {
      p.activate(setup);
      passEffectsStack(game);
    }
    expect(object(p.zone("field")[0]!).damage).toBe(amount);
    activateFor(crimsonRupture, amount >= 20 ? 1 : 3, {
      targets: { "target-1": [sword.objectId] },
    });
    passEffectsStack(game);
    expect(object(sword).zone).toBe("banishment");
  });
