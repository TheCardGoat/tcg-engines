import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { expectAgilityThree } from "../../../testing/entry-agility.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { mastermindScheme } from "./mastermind-scheme.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers 9lbewemius-a1 */
describe("mastermindScheme — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: mastermindScheme, printedCost: 6 });
});

/** @covers 9lbewemius-a2 */
for (const n of [0, 3, 4, 5])
  it(`doubles preparation before checking for eight, starting=${n}`, () => {
    const setup = entryConditionResponse("prepare", {
      kind: "add-counter",
      subject: { kind: "champion", player: "controller" },
      counter: "preparation",
      amount: n,
    });
    const { game, p, object, pay } = cardScenario(mastermindScheme, {
      reserve: 6,
      zones: { hand: [setup, mastermindScheme] },
    });
    const hero = p.zone("field")[0]!;
    p.activate(setup);
    passEffectsStack(game);
    p.activate(mastermindScheme, { reservePayment: pay(6) });
    passEffectsStack(game);
    expect(object(hero).counters.preparation ?? 0).toBe(2 * n);
    expectAgilityThree(game, n >= 4);
  });
