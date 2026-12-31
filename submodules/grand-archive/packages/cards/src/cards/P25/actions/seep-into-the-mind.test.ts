import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { seepIntoTheMind } from "./seep-into-the-mind.ts";
import { it, expect } from "vitest";

/** @covers 7mHiO4YySz-a1 */
/** @covers 7mHiO4YySz-a2 */
for (const sheen of [0, 5, 6, 7])
  for (const champion of [true, false])
    it(`opponent places three sheen, Merlin can inspect and discard from that opponent at six, sheen=${sheen}, champion=${champion}`, () => {
      const { game, p, q, object, pay, hero, foe } = sheenScenario(sheen, {
        zones: { hand: [seepIntoTheMind] },
        opponent: { field: [giantTortoise], memory: [fireball, galesMare] },
      });
      const target = champion ? foe : q.card(giantTortoise),
        chosen = q.card(fireball);
      const use = (player: typeof p) =>
        p.activate(seepIntoTheMind, {
          reservePayment: pay(3),
          targets: { "target-player": [player.id] },
        });
      expect(() => use(p)).toThrow();
      use(q);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      expect(() => answerDecision(game, "resolve-effect-choice", [hero.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [target.objectId]);
      passEffectsStack(game);
      expect(object(target).counters["named:sheen"]).toBe(3);
      if (sheen >= 6) {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: p.id,
        });
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [p.zone("memory")[0]!.objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(chosen).zone).toBe(sheen >= 6 ? "graveyard" : "memory");
      expect(object(q.card(galesMare)).zone).toBe("memory");
    });
