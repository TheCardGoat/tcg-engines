import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { describe, it, expect } from "vitest";
import { imperialSentry } from "./imperial-sentry.ts";
import { proveClassIntercept } from "../../../testing/class-intercept.ts";

/** @covers plywc08c9h-a1 */
describe("imperial-sentry — Class Bonus Intercept", () =>
  proveClassIntercept(imperialSentry, "plywc08c9h-a1"));

/** @covers plywc08c9h-a2 */
for (const level of [0, 1, 2, 3])
  it(`adds life at level two and survives exactly three damage only then, level=${level}`, () => {
    const { p, stat, object, game, pay } = cardScenario(imperialSentry, {
      level,
      reserve: 3,
      zones: { field: [imperialSentry], hand: copies(3, flickeringCinder) },
    });
    const source = p.card(imperialSentry);
    expect(stat(source, "life")).toBe(level >= 2 ? 4 : 3);
    for (const spell of p.cards(flickeringCinder)) {
      p.activate(spell, { reservePayment: pay(1), targets: { "target-1": [source.objectId] } });
      passEffectsStack(game);
    }
    expect(object(source).zone).toBe(level >= 2 ? "field" : "graveyard");
  });
