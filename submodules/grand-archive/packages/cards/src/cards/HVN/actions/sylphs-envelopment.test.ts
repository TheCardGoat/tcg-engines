import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { maidenOfShimmeringAir } from "../phantasias/maiden-of-shimmering-air.ts";
import { sylphsEnvelopment } from "./sylphs-envelopment.ts";
import { it, expect } from "vitest";

/** @covers c7d7xdy3y9-a1 */
for (const matching of [true, false])
  it(`returns a friendly ally rested and checks its new characteristics, matching=${matching}`, () => {
    const target = matching ? maidenOfShimmeringAir : giantTortoise;
    const { game, p, q, object, pay } = cardScenario(sylphsEnvelopment, {
      reserve: 2,
      zones: { hand: [sylphsEnvelopment], field: [target] },
      opponent: { field: [target], "main-deck": copies(2) },
    });
    const ally = p.card(target),
      old = object(ally).incarnation;
    const activate = (id: typeof ally.objectId) =>
      p.activate(sylphsEnvelopment, { targets: { "target-ally": [id] }, reservePayment: pay(2) });
    expect(() => activate(q.card(target).objectId)).toThrow();
    activate(ally.objectId);
    passEffectsStack(game);
    expect(object(ally).incarnation).toBe(old + 2);
    expect(object(ally).zone).toBe("field");
    expect(object(ally).states.has("rested")).toBe(true);
    expect((object(ally).counters.buff ?? 0) === 1).toBe(matching);
    if (matching)
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({
          type: "object-moved",
          objectId: ally.objectId,
          to: "field",
          initialCounters: expect.objectContaining({ buff: 1 }),
        }),
      );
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
