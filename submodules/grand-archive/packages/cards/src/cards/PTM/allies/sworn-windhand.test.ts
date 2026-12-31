import { omenScenario } from "../../../testing/omen-scenario.ts";
import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { swornWindhand } from "./sworn-windhand.ts";
import { proveClassTaunt } from "../../../testing/class-taunt.ts";

/** @covers 9ewgUjy34b-a1 */
describe("swornWindhand — class Taunt", () => {
  proveClassTaunt(swornWindhand);
});

/** @covers 9ewgUjy34b-a2 */
for (const n of [0, 1, 2])
  it(`adds two plus the omen count during retaliation only, omens=${n}`, () => {
    const { game, p, q, stat } = omenScenario(swornWindhand, copies(n, blitzMage), {
      firstPlayer: "playerTwo",
      zones: { field: [swornWindhand] },
      opponent: { field: [giantTortoise], banishment: [blitzMage] },
    });
    const source = p.card(swornWindhand),
      attacker = q.card(giantTortoise);
    expect(stat(source, "power")).toBe(1);
    q.declareAttack(attacker, source);
    for (let i = 0; i < 32 && currentDecision(game)?.kind !== "choose-retaliators"; i++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(wait.kind);
      game.player(wait.playerId).pass();
    }
    answerDecision(game, "choose-retaliators", [source.objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(attacker.objectId)).toBe(3 + n);
    expect(stat(source, "power")).toBe(1);
  });
