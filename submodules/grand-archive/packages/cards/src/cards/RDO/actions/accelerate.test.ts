import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { proveDrawCardResolution } from "../../../testing/draw-card-resolution.ts";
import { describe, it, expect } from "vitest";
import { accelerate } from "./accelerate.ts";

/** @covers 6yW2zOwWmU-a2 */
describe("accelerate draw", () => {
  proveDrawCardResolution({ card: accelerate, destination: "memory" });
});

/** @covers 6yW2zOwWmU-a1 */
for (const expired of [true, false])
  it(`gives one eligible activation fast timing within this turn, expired=${expired}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(accelerate, {
      firstPlayer: "playerTwo",
      reserve: 10,
      zones: { hand: [accelerate, ordinaryHorse, ordinaryHorse], "main-deck": copies(5) },
      opponent: { "main-deck": copies(5) },
    });
    const [first, second] = p.cards(ordinaryHorse),
      top = p.zone("main-deck")[0]!;
    q.pass();
    activateFor(accelerate, 2);
    passEffectsStack(game);
    expect(object(top).zone).toBe("memory");
    if (expired) {
      advanceToMain(game, p.id);
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
      const before = game.state;
      expect(() => p.activate(first!, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      expect(game.state).toEqual(before);
      passEffectsStack(game);
      activateFor(first!, 3);
      passEffectsStack(game);
    } else {
      q.pass();

      activateFor(first!, 3);
      const before = game.state;
      expect(() => p.activate(second!, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      expect(game.state).toEqual(before);
      passEffectsStack(game);
      advanceToMain(game, p.id);
    }
    expect(object(first!).zone).toBe("field");
    activateFor(second!, 3);
    passEffectsStack(game);
    expect(object(second!).zone).toBe("field");
  });
