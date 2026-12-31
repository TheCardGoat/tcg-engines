import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fractalOfIntrusion } from "./fractal-of-intrusion.ts";
import { it, expect } from "vitest";

/** @covers cfpwakb1k0-a1 */
for (const branch of ["discard", "decline", "empty"])
  it(`announces an opponent only after a banish, then takes a card from that memory, ${branch}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(fractalOfIntrusion, {
      reserve: 4,
      zones: {
        hand: [fractalOfIntrusion, blitzMage],
        graveyard: [giantTortoise, reclaim, reclaim],
      },
      opponent: {
        hand: [giantTortoise],
        memory: branch === "empty" ? [] : [giantTortoise, blitzMage],
      },
    });
    const floating = p.cards(reclaim)[0]!,
      held = p.card(blitzMage),
      memory = q.zone("memory");
    activateFor(fractalOfIntrusion, 3);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", branch !== "decline");
    if (branch !== "decline") {
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(giantTortoise).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [floating.objectId]);
      passEffectsStack(game);
      expect(object(floating).zone).toBe("banishment");
      const choose = (id: typeof p.id) =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [id] },
        });
      expect(() => choose(p.id)).toThrow();
      choose(q.id);
      passEffectsStack(game);
      if (branch === "discard") {
        expect(currentDecision(game)).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: p.id,
        });
        const restored = resumeScenario(game);
        for (const pending of [game, restored.game]) {
          for (const bad of [held, q.zone("hand")[0]!, p.zone("memory")[0]!])
            expect(() =>
              answerDecision(pending, "resolve-effect-choice", [bad.objectId]),
            ).toThrow();
          answerDecision(pending, "resolve-effect-choice", [memory[1]!.objectId]);
          expect(pending.player(q.id).zone("graveyard")).toEqual([memory[1]!]);
          expect(
            pending.state.eventHistory.find((e) => e.type === "cards-looked-at"),
          ).toMatchObject({ playerId: p.id, objectIds: memory.map((c) => c.objectId) });
        }
      }
    }
    expect(currentDecision(game)).toBeUndefined();
    expect(object(held).zone).toBe("hand");
    expect(q.zone("memory")).toHaveLength(branch === "discard" ? 1 : memory.length);
    expect(object(floating).zone).toBe(branch === "decline" ? "graveyard" : "banishment");
  });
