import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { witheringGrasp } from "./withering-grasp.ts";
import { it, expect } from "vitest";

/** @covers wftz07gc85-a1 */
/** @covers wftz07gc85-a2 */
for (const name of ["Diao Chan", "Other"])
  for (const save of [true, false])
    it(`places Wither, checks the lineage draw and the next main phase, name=${name}, pay=${save}`, () => {
      const { p, q, game, object, pay } = cardScenario(witheringGrasp, {
        name,
        reserve: 2,
        zones: { hand: [witheringGrasp], "main-deck": copies(6) },
        opponent: { field: [giantTortoise], hand: copies(2), "main-deck": copies(6) },
      });
      const target = q.card(giantTortoise),
        top = p.zone("main-deck")[0]!;
      const cast = (ref: typeof target) =>
        p.activate(witheringGrasp, {
          reservePayment: pay(2),
          targets: { "target-1": [ref.objectId] },
        });
      for (const player of [p, q]) expect(() => cast(player.zone("field")[0]!)).toThrow();
      cast(target);
      passEffectsStack(game);
      expect(object(target).counters.wither).toBe(1);
      expect(object(top).zone).toBe(name === "Diao Chan" ? "memory" : "main-deck");
      advanceToMain(game, q.id);
      passEffectsStack(game);
      expect(currentDecision(game)?.playerId).toBe(q.id);
      answerDecision(
        game,
        "resolve-effect-payment",
        save ? { reservePayment: [{ kind: "card", cardId: q.zone("hand")[0]!.objectId }] } : false,
      );
      passEffectsStack(game);
      if (save)
        answerDecision(game, "resolve-counter-allocation", {
          allocations: [{ objectId: target.objectId, amount: 1 }],
        });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(object(target).zone).toBe(save ? "field" : "graveyard");
      expect(object(target).counters.wither ?? 0).toBe(0);
    });
