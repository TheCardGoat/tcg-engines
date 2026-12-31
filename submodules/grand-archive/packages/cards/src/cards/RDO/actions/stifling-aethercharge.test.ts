import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ardusFloodborneDeacon } from "../allies/ardus-floodborne-deacon.ts";
import { describe, it, expect } from "vitest";
import { stiflingAethercharge } from "./stifling-aethercharge.ts";
import { proveOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";

/** @covers bYrLVjKSCL-a2 */
describe("stifling-aethercharge — optional Aetherwing loading", () => {
  proveOptionalAetherwingLoad(stiflingAethercharge, true);
});

/** @covers bYrLVjKSCL-a1 */
for (const correct of [true, false])
  it(`negates only On Enter triggers from the selected ally, matching source=${correct}`, () => {
    const { p, q, game, object, pay } = cardScenario(stiflingAethercharge, {
      reserve: 5,
      zones: {
        hand: [stiflingAethercharge, ardusFloodborneDeacon],
        field: [giantTortoise],
        "main-deck": copies(5),
      },
    });
    const source = p.card(ardusFloodborneDeacon);
    p.activate(source, { reservePayment: pay(3) });
    p.pass();
    q.pass();
    expect(game.state.stack.at(-1)?.kind).toBe("triggered-ability");
    const trigger = game.state.stack.at(-1)!;
    expect(() =>
      p.activate(stiflingAethercharge, {
        reservePayment: pay(2),
        targets: { "target-1": [p.zone("field")[0]!.objectId] },
      }),
    ).toThrow();
    p.activate(stiflingAethercharge, {
      reservePayment: pay(2),
      targets: { "target-1": [correct ? source.objectId : p.card(giantTortoise).objectId] },
    });
    passEffectsStack(game);
    if (game.state.decision) answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(
      game.state.eventHistory.some(
        (event) => event.type === "stack-item-negated" && event.item.id === trigger.id,
      ),
    ).toBe(correct);
    expect(object(source).zone).toBe("field");
    expect(p.zone("main-deck")).toHaveLength(correct ? 5 : 2);
  });
