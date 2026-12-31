import { attackScenario } from "../../../testing/attack-scenario.ts";
import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { describe, it, expect } from "vitest";
import { riptideSlash } from "./riptide-slash.ts";
import { proveClassAttackGlimpse } from "../../../testing/class-attack-glimpse.ts";

/** @covers 1tzgcxyky2-a1 */
describe("riptideSlash Class Bonus attack Glimpse", () =>
  proveClassAttackGlimpse(riptideSlash, "attack"));

/** @covers 1tzgcxyky2-a2 */
for (const branch of ["accept", "decline", "survived"])
  it(`offers the top card only for a kill, ${branch}`, () => {
    const { game, p, q, attack, object } = attackScenario(riptideSlash, 2, {
      matching: false,
      zones: { "main-deck": [reclaim, giantTortoise] },
      opponent: { field: [blitzMage, giantTortoise] },
    });
    const top = p.zone("main-deck")[0]!,
      next = p.zone("main-deck")[1]!;
    attack(branch === "survived" ? q.card(giantTortoise) : q.card(blitzMage));
    if (branch !== "survived") {
      advanceCombatToTrigger(game, "1tzgcxyky2-a2");
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", branch === "accept");
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(top).zone).toBe(branch === "accept" ? "graveyard" : "main-deck");
    expect(object(next).zone).toBe("main-deck");
  });
