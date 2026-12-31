import { describe, expect, it } from "vitest";
import { lacunarityGuide } from "./lacunarity-guide.ts";
import { hydratingFractal } from "../../PRD/phantasias/hydrating-fractal.ts";
import { proveSupportedStealth } from "../../../testing/supported-stealth.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers 6rheGKZGyG-a1 */
describe("lacunarityGuide — supported Stealth", () => {
  proveSupportedStealth(lacunarityGuide, hydratingFractal, true);
});

/** @covers 6rheGKZGyG-a2 */
const levelOne = lineageTestChampion("Silvie", 1);
for (const method of ["sacrifice", "memory", "floating"] as const) {
  it(`allows an independent ${method} payment for a champion`, () => {
    const { game, p, q, object } = cardScenario(lacunarityGuide, {
      phase: "materialize",
      zones: {
        field: [lacunarityGuide, hydratingFractal, deepSeaFractal],
        "material-deck": [levelOne, trainingSword],
        memory: copies(method === "memory" ? 1 : 0),
        graveyard: method === "floating" ? [fastCure] : [],
      },
      opponent: { field: [hydratingFractal] },
    });
    const first = p.card(hydratingFractal),
      second = p.card(deepSeaFractal);
    const before = game.state;
    const costSelections = [[first.objectId, second.objectId]];
    for (const bad of [
      [first.objectId],
      [first.objectId, first.objectId],
      [first.objectId, q.card(hydratingFractal).objectId],
      [p.card(lacunarityGuide).objectId, second.objectId],
    ]) {
      expect(() =>
        p.materialize(levelOne, { costOptionIndex: 1, costSelections: [bad] }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() => p.materialize(trainingSword, { costOptionIndex: 1, costSelections })).toThrow();
    expect(game.state).toEqual(before);
    expect(
      p
        .legalCommands()
        .some(
          ({ command }) =>
            command.move === "materialize" &&
            command.cardId === p.card(levelOne).objectId &&
            (method === "sacrifice"
              ? command.costOptionIndex === 1
              : method === "floating"
                ? command.floatingMemoryCardIds?.length === 1
                : command.costOptionIndex === undefined),
        ),
    ).toBe(true);
    if (method === "sacrifice") p.materialize(levelOne, { costOptionIndex: 1, costSelections });
    else if (method === "floating")
      p.materialize(levelOne, {
        costOptionIndex: 0,
        floatingMemoryCardIds: [p.card(fastCure).objectId],
      });
    else p.materialize(levelOne);
    expect(game.state.stack.at(-1)?.kind).toBe("materialization");
    for (const fractal of [first, second])
      expect(object(fractal).zone).toBe(method === "sacrifice" ? "graveyard" : "field");
    expect(p.zone("banishment")).toHaveLength(method === "sacrifice" ? 0 : 1);
    expect(q.cards(hydratingFractal, { zone: "field" })).toHaveLength(1);
    passEffectsStack(game);
    expect(
      p.zone("field").some((ref) => object(ref).activeDefinitionId === levelOne.canonicalId),
    ).toBe(true);
  });
}
it("does not ask for a sacrifice when Lacunarity Guide enters", () => {
  const { game, p, pay } = cardScenario(lacunarityGuide, {
    reserve: 3,
    zones: { hand: [lacunarityGuide], field: [deepSeaFractal, hydratingFractal] },
  });
  p.activate(lacunarityGuide, { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  expect(p.cards(lacunarityGuide, { zone: "field" })).toHaveLength(1);
  expect(p.zone("graveyard")).toHaveLength(0);
});
