import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { sinisterMindreaver } from "./sinister-mindreaver.ts";

/** @covers jozihslnhz-a1 */
describe("Sinister Mindreaver Fast Activation", () => {
  proveClassBonusFastActivation(sinisterMindreaver, "none");
});

/** @covers jozihslnhz-a3 */
for (const n of [0, 1, 2])
  it(`the attacker looks and discards up to two, the defender replaces only the discarded cards, n=${n}`, () => {
    const { game, p, q, object } = cardScenario(sinisterMindreaver, {
      zones: { field: [sinisterMindreaver] },
      opponent: { memory: copies(3), "main-deck": copies(4) },
    });
    const memory = q.zone("memory"),
      deck = q.zone("main-deck");
    p.declareAttack(sinisterMindreaver, q.zone("field")[0]!);
    advanceCombatToTrigger(game, "jozihslnhz-a3");
    passEffectsStack(game);
    expect(game.state.eventHistory).toContainEqual(
      expect.objectContaining({
        type: "cards-looked-at",
        playerId: p.id,
        objectIds: memory.map((c) => c.objectId),
      }),
    );
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
    const submit = (ids: string[]) => answerDecision(game, "resolve-effect-choice", ids);
    for (const bad of [
      memory.map((c) => c.objectId),
      [deck[0]!.objectId],
      [memory[0]!.objectId, memory[0]!.objectId],
    ])
      expect(() => submit(bad)).toThrow();
    submit(memory.slice(0, n).map((c) => c.objectId));
    game.resolveCombatWithoutRetaliation();
    for (const card of memory.slice(0, n)) {
      expect(object(card).zone).toBe("graveyard");
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({ type: "object-moved", objectId: card.objectId, discarded: true }),
      );
    }
    expect(
      q
        .zone("memory")
        .map((c) => c.objectId)
        .sort(),
    ).toEqual([...memory.slice(n), ...deck.slice(0, n)].map((c) => c.objectId).sort());
    expect(q.zone("main-deck")).toHaveLength(4 - n);
    expect(p.zone("memory")).toHaveLength(0);
  });
