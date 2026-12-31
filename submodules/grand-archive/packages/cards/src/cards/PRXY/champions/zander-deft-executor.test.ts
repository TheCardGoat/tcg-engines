import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { staggeringStrike } from "../../P24/attacks/staggering-strike.ts";
import { corhaziArsonist } from "../../FTC/allies/corhazi-arsonist.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { shadowstrike } from "../../P24/attacks/shadowstrike.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { zanderDeftExecutor } from "./zander-deft-executor.ts";

/** @covers fc4ic5fmaa-a1 */
describe("Zander, Deft Executor — Lineage restriction", () => {
  proveChampionLineage({
    card: zanderDeftExecutor,
    lineageName: "Zander",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers fc4ic5fmaa-a2 */
for (const choice of ["action", "attack", "decline"])
  it(`puts two preparation counters on Zander and can spend one for a friendly Assassin action or attack, ${choice}`, () => {
    const { game, p, q, object } = cardScenario(zanderDeftExecutor, {
      phase: "materialize",
      name: "Zander",
      lineage: [lineageTestChampion("Zander", 1)],
      zones: {
        "material-deck": [zanderDeftExecutor],
        memory: copies(2),
        graveyard: [shadowstrike, elucidatePlans, corhaziArsonist, staggeringStrike],
      },
      opponent: { graveyard: [shadowstrike] },
    });
    const hero = p.zone("field")[0]!,
      action = p.card(elucidatePlans),
      attack = p.card(shadowstrike);
    p.materialize(zanderDeftExecutor);
    passEffectsStack(game);
    expect(object(hero).counters.preparation).toBe(2);
    answerDecision(game, "resolve-optional-effect", choice !== "decline");
    passEffectsStack(game);
    if (choice !== "decline") {
      expect(object(hero).counters.preparation).toBe(1);
      const before = game.state;
      for (const wrong of [q.card(shadowstrike), p.card(corhaziArsonist), p.card(staggeringStrike)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-choice", [
        choice === "action" ? action.objectId : attack.objectId,
      ]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(hero).counters.preparation).toBe(choice === "decline" ? 2 : 1);
    expect(object(action).zone).toBe(choice === "action" ? "hand" : "graveyard");
    expect(object(attack).zone).toBe(choice === "attack" ? "hand" : "graveyard");
  });
