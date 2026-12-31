import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galewindScout } from "../../HVN/allies/galewind-scout.ts";
import { windyLeap } from "./windy-leap.ts";
import { it, expect } from "vitest";

/** @covers 0xk8GPkiOz-a1 */
for (const matching of [true, false])
  it(`returns a friendly ally rested and checks its new characteristics, matching=${matching}`, () => {
    const target = matching ? galewindScout : giantTortoise;
    const { game, p, q, object, pay } = cardScenario(windyLeap, {
      reserve: 2,
      zones: { hand: [windyLeap], field: [target] },
      opponent: { field: [target], "main-deck": copies(2) },
    });
    const ally = p.card(target),
      old = object(ally).incarnation;
    const activate = (id: typeof ally.objectId) =>
      p.activate(windyLeap, { targets: { "target-ally": [id] }, reservePayment: pay(2) });
    expect(() => activate(q.card(target).objectId)).toThrow();
    activate(ally.objectId);
    passEffectsStack(game);
    expect(object(ally).incarnation).toBe(old + 2);
    expect(object(ally).zone).toBe("field");
    expect(object(ally).states.has("rested")).toBe(true);
    expect(object(ally).states.has("distant")).toBe(matching);
    expect(game.state.eventHistory).toContainEqual(
      expect.objectContaining({
        type: "object-moved",
        objectId: ally.objectId,
        from: "banishment",
        to: "field",
        entryStates: expect.arrayContaining(["rested"]),
      }),
    );
  });
