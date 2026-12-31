import { answerDecision, resolveWithRetaliator } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { lurkingAssailant } from "./lurking-assailant.ts";
import { proveStateStealth } from "../../../testing/state-stealth.ts";

/** @covers uq2r6v374c-a1 */
describe("lurking-assailant — conditional Stealth", () => {
  proveStateStealth(lurkingAssailant, "awake");
});

/** @covers uq2r6v374c-a2 */
for (const level of [0, 1, 2])
  it(`can retaliate when another unit defends starting at level one, level=${level}`, () => {
    const { p, q, game, object } = cardScenario(lurkingAssailant, {
      level,
      firstPlayer: "playerTwo",
      zones: { field: [lurkingAssailant] },
      opponent: { field: [giantTortoise] },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(lurkingAssailant),
      attacker = q.card(giantTortoise);
    q.declareAttack(attacker, hero);
    if (level) resolveWithRetaliator(game, ally);
    else {
      for (let i = 0; game.state.combat && i < 32; i++) {
        const wait = game.waitState();
        if (game.state.decision?.kind === "choose-retaliators") {
          expect(() => answerDecision(game, "choose-retaliators", [ally.objectId])).toThrow();
          answerDecision(game, "choose-retaliators", []);
        } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
        else throw new Error("Expected combat window");
      }
    }
    expect(game.state.combat).toBeNull();
    expect(object(hero).damage).toBe(1);
    expect(game.markedDamage(attacker.objectId)).toBe(level ? 2 : 0);
  });
