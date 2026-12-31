import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { batteryCoreX } from "./battery-core-x.ts";
import { describe, it, expect } from "vitest";
import { veltechPresidentialCard } from "./veltech-presidential-card.ts";
import { proveFilteredCostScope } from "../../../testing/filtered-cost-scope.ts";

/** @covers S84TY03uxj-a2 */
describe("veltech-presidential-card — cost scope", () => {
  proveFilteredCostScope(veltechPresidentialCard, "veltech");
});

/** @covers S84TY03uxj-a3 */
for (const contribute of [false, true])
  it(`can banish the Presidential Card for one memory only on VelTech, contributed=${contribute}`, () => {
    const { p, game, object } = cardScenario(veltechPresidentialCard, {
      phase: "materialize",
      zones: {
        field: [veltechPresidentialCard],
        memory: contribute ? [] : copies(1),
        "material-deck": [batteryCoreX, crystalOfArgus],
      },
    });
    const source = p.card(veltechPresidentialCard),
      target = p.card(batteryCoreX),
      other = p.card(crystalOfArgus);
    const contribution = {
      paymentContributions: [{ ruleId: `static:${source.objectId}:S84TY03uxj-a3:0` }],
    };
    const before = game.state;
    expect(() => p.materialize(other, contribution)).toThrow();
    if (contribute) expect(() => p.materialize(target)).toThrow();
    expect(game.state).toEqual(before);
    expect(
      p
        .legalCommands()
        .some(
          ({ command }) =>
            command.move === "materialize" &&
            command.cardId === target.objectId &&
            Boolean(command.paymentContributions?.length) === contribute,
        ),
    ).toBe(true);
    p.materialize(target, contribute ? contribution : {});
    expect(object(source).zone).toBe(contribute ? "banishment" : "field");
    expect(object(target).zone).toBe("effects-stack");
    expect(p.zone("memory")).toHaveLength(0);
    passEffectsStack(game);
    expect(object(target).zone).toBe("field");
  });
