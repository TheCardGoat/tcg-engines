import {
  answerDecision,
  currentDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { aeneanSparkAlight } from "../../PRD/actions/aenean-spark-alight.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { shademistPriestess } from "./shademist-priestess.ts";
import { it, expect } from "vitest";

/** @covers w1d0uc5dxZ-a2 */
for (const mode of ["accept", "decline", "own source", "ally"])
  it(`offers recovery only when an opposing source damages our champion, ${mode}`, () => {
    const { p, q, game, object, pay } = cardScenario(shademistPriestess, {
      reserve: 2,
      zones: { hand: [aeneanSparkAlight], field: [shademistPriestess, giantTortoise] },
      opponent: { field: [giantTortoise] },
      firstPlayer: mode === "own source" ? "playerOne" : "playerTwo",
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      ally = p.card(giantTortoise);
    if (mode === "own source") {
      p.activate(aeneanSparkAlight, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
    } else {
      q.declareAttack(q.card(giantTortoise), mode === "ally" ? ally : hero);
      if (mode === "ally") game.resolveCombatWithoutRetaliation();
      else {
        advanceCombatToTrigger(game, "w1d0uc5dxZ-a2");
        passEffectsStack(game);
        expect(object(hero).damage).toBe(1);
        answerDecision(game, "resolve-optional-effect", mode === "accept");
        passEffectsStack(game);
        if (game.state.combat) game.resolveCombatWithoutRetaliation();
      }
    }
    expect(currentDecision(game)).toBeFalsy();
    expect(object(foe).damage).toBe(0);
    expect(object(hero).damage).toBe(mode === "own source" ? 2 : mode === "decline" ? 1 : 0);
    expect(game.markedDamage(ally.objectId)).toBe(mode === "ally" ? 1 : 0);
  });
