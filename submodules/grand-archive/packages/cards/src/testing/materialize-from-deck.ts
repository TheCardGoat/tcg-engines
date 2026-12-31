import { expect, it } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "./card-scenario.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

/** Searching and Finding 1–4, Materialization 2–3.4. The second card gets its own stack item. */
export function proveMaterializeFromDeck(
  source: GrandArchiveTestCardDefinition,
  test: {
    play: "activate" | "materialize";
    cost: number;
    legal: readonly [GrandArchiveTestCardDefinition, number][];
    illegal: readonly GrandArchiveTestCardDefinition[];
    mandatory?: true;
    classBonus?: true;
  },
) {
  const natural = test.play === "materialize";
  function setup(matching = true) {
    const { game, p, pay } = cardScenario(source, {
      phase: natural ? "materialize" : "main",
      matching,
      reserve: natural ? 0 : test.cost,
      zones: {
        "material-deck": [
          ...(natural ? [source] : []),
          ...test.legal.map(([card]) => card),
          ...test.illegal,
        ],
        hand: natural ? [] : [source],
        memory: copies(natural ? test.cost : 0),
      },
      opponent: { "material-deck": [test.legal[0]![0]] },
    });
    if (natural) p.materialize(source);
    else p.activate(source, { reservePayment: pay(test.cost) });
    expect(game.state.decision).toBeNull();
    passEffectsStack(game);
    return resumeScenario(game);
  }

  if (test.classBonus)
    it("requires the matching class before searching", () => {
      const { game, p } = setup(false);
      expect(game.state.decision).toBeNull();
      expect(p.cards(test.legal[0]![0], { zone: "material-deck" })).toHaveLength(1);
      expect(p.cards(source, { zone: "field" })).toHaveLength(1);
    });

  for (const [card, memory] of test.legal) {
    it(`selects ${card.slug} in the controller's material deck and pays ${memory} memory`, () => {
      const { game, p, q } = setup();
      const selected = p.card(card);
      const before = game.state;
      const invalid = [
        [q.card(test.legal[0]![0]).objectId],
        ...test.illegal.map((other) => [p.card(other).objectId]),
        [selected.objectId, selected.objectId],
      ];
      if (test.mandatory) invalid.push([]);
      for (const ids of invalid) {
        expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
        expect(game.state).toEqual(before);
      }
      if (!test.mandatory) {
        const failed = resumeScenario(game);
        answerDecision(failed.game, "resolve-effect-choice", []);
        expect(failed.object(selected).zone).toBe("material-deck");
        expect(failed.game.state.stack).toHaveLength(0);
      }
      answerDecision(game, "resolve-effect-choice", [selected.objectId]);
      const restored = resumeScenario(game);
      const pending = restored.game.state;
      expect(pending.decision).toMatchObject({
        kind: "announce-effect-materialization",
        playerId: p.id,
        cardId: selected.objectId,
      });
      if (test.mandatory) {
        expect(() =>
          answerDecision(restored.game, "announce-effect-materialization", false),
        ).toThrow();
        expect(restored.game.state).toEqual(pending);
      }
      const available = restored.p.zone("memory").length;
      answerDecision(restored.game, "announce-effect-materialization", {});
      expect(restored.object(selected).zone).toBe("effects-stack");
      expect(restored.game.state.stack.at(-1)).toMatchObject({
        kind: "materialization",
        controllerId: p.id,
      });
      expect(restored.p.zone("memory")).toHaveLength(available - memory);
      passEffectsStack(restored.game);
      expect(restored.object(selected).zone).toBe("field");
      expect(restored.game.state.decision).toBeNull();
      expect(restored.q.zone("material-deck")).toHaveLength(1);
    });
  }
}
