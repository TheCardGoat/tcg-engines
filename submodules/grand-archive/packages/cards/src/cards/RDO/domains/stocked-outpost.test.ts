import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { stockedOutpost } from "./stocked-outpost.ts";

/** @covers AOMXEGeSQk-a2 */
describe("Stocked Outpost — entry draw", () => {
  proveOnEnterDraw({
    card: stockedOutpost,
    abilityId: "AOMXEGeSQk-a2",
    cost: { kind: "reserve", amount: 2 },
    destination: "memory",
  });
});

/** @covers AOMXEGeSQk-a3 */
for (const opposing of [true, false])
  it(`draws for the opponent on their own turn only, opposing=${opposing}`, () => {
    const destroy = entryConditionResponse("destroy-domain", {
      kind: "destroy",
      subject: {
        kind: "each",
        collection: { zones: ["field"], filter: { kind: "type", oneOf: ["DOMAIN"] } },
      },
    });
    const { game, p, q, object } = cardScenario(stockedOutpost, {
      firstPlayer: opposing ? "playerTwo" : "playerOne",
      zones: { field: [stockedOutpost], hand: [destroy], "main-deck": copies(4) },
      opponent: { "main-deck": copies(4) },
    });
    const source = p.card(stockedOutpost),
      top = q.zone("main-deck")[0]!;
    if (opposing) q.pass();
    p.activate(destroy);
    passEffectsStack(game);
    expect(object(source).zone).toBe("graveyard");
    expect(object(top).zone).toBe(opposing ? "memory" : "main-deck");
    expect(p.zone("memory")).toHaveLength(0);
  });
