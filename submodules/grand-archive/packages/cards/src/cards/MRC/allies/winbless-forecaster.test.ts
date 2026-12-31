import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { winblessForecaster } from "./winbless-forecaster.ts";
import { it, expect } from "vitest";

/** @covers dm44nt1lyk-a1 */
for (const amount of [1, 3])
  it(`adds one enlighten per event on the friendly champion only, amount=${amount}`, () => {
    const gain = entryConditionResponse("gain", {
      kind: "add-counter",
      subject: { kind: "champion", player: "controller" },
      counter: "enlighten",
      amount,
    });
    const { game, p, q, object } = cardScenario(winblessForecaster, {
      zones: { field: [winblessForecaster], hand: copies(2, gain) },
      opponent: { hand: [gain] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    for (const [index, action] of p.cards(gain).entries()) {
      p.activate(action);
      passEffectsStack(game);
      expect(object(hero).counters.enlighten).toBe((index + 1) * (amount + 1));
    }
    p.pass();
    q.activate(gain);
    passEffectsStack(game);
    expect(object(foe).counters.enlighten).toBe(amount);
  });
