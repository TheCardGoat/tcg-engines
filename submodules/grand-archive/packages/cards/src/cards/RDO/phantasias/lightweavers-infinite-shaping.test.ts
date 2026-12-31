import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { corhaziLightblade } from "../../DOA/allies/corhazi-lightblade.ts";
import { elucidatePlans } from "../actions/elucidate-plans.ts";
import { describe, it, expect } from "vitest";
import { lightweaversInfiniteShaping } from "./lightweavers-infinite-shaping.ts";
import { proveEndSacrifice } from "../../../testing/end-sacrifice.ts";

/** @covers RBco1DfZ1B-a3 */
describe("Lightweaver's Infinite Shaping end sacrifice", () =>
  proveEndSacrifice(lightweaversInfiniteShaping, "RBco1DfZ1B-a3"));

/** @covers RBco1DfZ1B-a1 */
/** @covers RBco1DfZ1B-a2 */
for (const zander of [true, false])
  it(`reveals every memory card and copies the other cards' reveal abilities only with Zander, bonus=${zander}`, () => {
    const { game, p, q, object } = cardScenario(lightweaversInfiniteShaping, {
      name: zander ? "Zander" : "Tristan",
      zones: {
        hand: [lightweaversInfiniteShaping, ...copies(13, corhaziLightblade)],
        memory: [elucidatePlans],
      },
      opponent: { memory: [elucidatePlans] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    const paid = p
      .cards(corhaziLightblade)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    expect(() =>
      p.activate(lightweaversInfiniteShaping, { reservePayment: paid.slice(1) }),
    ).toThrow();
    p.activate(lightweaversInfiniteShaping, { reservePayment: paid });
    const memory = p.zone("memory");
    expect(memory).toHaveLength(14);
    passEffectsStack(game);
    const reveals = game.state.eventHistory.flatMap((e) =>
      e.type === "card-revealed" && e.from === "memory" ? [e.objectId] : [],
    );
    expect(reveals.sort()).toEqual(memory.map((c) => c.objectId).sort());
    if (zander) {
      const order = currentDecision(game);
      if (order?.kind !== "order-triggered-abilities")
        throw new Error("Missing shared reveal triggers");
      expect(game.state.pendingTriggers.map((t) => t.sourceId).sort()).toEqual(
        memory.map((c) => c.objectId).sort(),
      );
      answerDecision(game, order.kind, order.pendingTriggerIds);
      passEffectsStack(game);
    }
    expect(p.zone("memory")).toEqual(memory);
    expect(object(hero).counters.preparation).toBe(zander ? 14 : 1);
    expect(object(foe).counters.preparation ?? 0).toBe(0);
  });
