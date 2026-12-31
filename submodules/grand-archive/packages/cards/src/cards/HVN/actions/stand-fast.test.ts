import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { standFast } from "./stand-fast.ts";
import { provePhaseRestrictedAction } from "../../../testing/phase-restricted-action.ts";

/** @covers ao1cfkhbp6-a1 */
describe("standFast activation phase", () => {
  provePhaseRestrictedAction(standFast, "end", true, "ally");
});

/** @covers ao1cfkhbp6-a2 */
for (const rested of [true, false])
  it(`wakes our ally and enforces Taunt and added life only through the opposing turn, rested=${rested}`, () => {
    const { game, p, q, object, pay, stat } = cardScenario(standFast, {
      reserve: 2,
      zones: { hand: [standFast], field: [giantTortoise], "main-deck": copies(5) },
      opponent: { field: [blitzMage], "main-deck": copies(6) },
    });
    const target = p.card(giantTortoise),
      hero = p.zone("field")[0]!,
      attacker = q.card(blitzMage),
      foe = q.zone("field")[0]!;
    const taunt = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(target)).some(
        (k) => k.name === "taunt",
      );
    if (rested) {
      p.declareAttack(target, foe);
      game.resolveCombatWithoutRetaliation();
    }
    advanceToPhase(game, p.id, "end");
    expect(object(target).states.has("rested")).toBe(rested);
    const cast = (unit = target) =>
      p.activate(standFast, {
        targets: { "target-ally": [unit.objectId] },
        reservePayment: pay(2),
      });
    expect(() => cast(hero)).toThrow();
    expect(() => cast(attacker)).toThrow();
    cast();
    passEffectsStack(game);
    expect(object(target).states.has("rested")).toBe(false);
    advanceToMain(game, q.id);
    expect(taunt()).toBe(true);
    expect(stat(target, "life")).toBe(7);
    expect(() => q.declareAttack(attacker, hero)).toThrow();
    q.declareAttack(attacker, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(3);
    advanceToMain(game, p.id);
    expect(taunt()).toBe(false);
    expect(stat(target, "life")).toBe(6);
  });
