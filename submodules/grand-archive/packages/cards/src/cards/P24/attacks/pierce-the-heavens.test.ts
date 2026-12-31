import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { palaceGuard } from "../../AMB/allies/palace-guard.ts";
import { pierceTheHeavens } from "./pierce-the-heavens.ts";
import { it, expect } from "vitest";

/** @covers yguf3aw2ct-a1 */
for (const branch of ["current", "earlier", "skipped", "other"])
  it(`requires Jin and an actual level-up this turn to ignore Taunt, ${branch}`, () => {
    const name = branch === "other" ? "Rai" : "Jin",
      next = lineageTestChampion(name, 1);
    const { game, p, q, source, hero, foe, object, pay } = attackScenario(pierceTheHeavens, 3, {
      phase: "materialize",
      name,
      zones: { memory: copies(1), "material-deck": [next], "main-deck": copies(5) },
      opponent: { field: [palaceGuard], "main-deck": copies(5) },
    });
    if (branch !== "skipped") p.materialize(next);
    advanceToMain(game, p.id);
    if (branch === "earlier") advanceToMain(game, p.id, game.state.turn.number);
    p.activate(source, { attackAttackerId: hero.objectId, reservePayment: pay(3) });
    passEffectsStack(game);
    const guard = q.card(palaceGuard);
    const choose = (target: typeof foe) =>
      answerDecision(game, "declare-resolved-attack", {
        attackerId: hero.objectId,
        targetIds: [target.objectId],
      });
    if (branch === "current") choose(foe);
    else {
      expect(() => choose(foe)).toThrow();
      choose(guard);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "current" ? 5 : 0);
    expect(object(guard).zone).toBe(branch === "current" ? "field" : "graveyard");
  });
