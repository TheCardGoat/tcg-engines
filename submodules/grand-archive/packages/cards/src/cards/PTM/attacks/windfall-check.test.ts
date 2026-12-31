import { attackScenario } from "../../../testing/attack-scenario.ts";
import {
  answerDecision,
  currentDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { goldenKnight } from "../allies/golden-knight.ts";
import { describe, it, expect } from "vitest";
import { windfallCheck } from "./windfall-check.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers e1jCu0neWY-a1 */
describe("Windfall Check — Command", () => {
  proveCommandAttack({ card: windfallCheck });
});

/** @covers e1jCu0neWY-a2 */
for (const branch of ["ally", "champion", "short"])
  it(`makes the hit champion's controller banish from their own graveyard, ${branch}`, () => {
    const { game, p, q, attack, foe } = attackScenario(windfallCheck, 2, {
      zones: { field: [goldenKnight], graveyard: copies(3) },
      opponent: { field: [giantTortoise], graveyard: copies(branch === "short" ? 2 : 4) },
    });
    attack(branch === "ally" ? q.card(giantTortoise) : foe, p.card(goldenKnight));
    advanceCombatToTrigger(game, "e1jCu0neWY-a2");
    passEffectsStack(game);
    if (branch !== "ally" && currentDecision(game)) {
      const ids = q.zone("graveyard").map((c) => c.objectId);
      expect(currentDecision(game)?.playerId).toBe(q.id);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [
          ...ids.slice(0, 2),
          p.zone("graveyard")[0]!.objectId,
        ]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", ids.slice(0, 3));
    }
    game.resolveCombatWithoutRetaliation();
    expect(q.zone("banishment")).toHaveLength(branch === "ally" ? 0 : branch === "short" ? 2 : 3);
    expect(p.zone("graveyard")).toHaveLength(4);
  });
