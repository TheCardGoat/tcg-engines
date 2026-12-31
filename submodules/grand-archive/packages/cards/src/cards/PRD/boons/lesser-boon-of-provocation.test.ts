import { advanceToMain, advanceToPhase } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfProvocation } from "./lesser-boon-of-provocation.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers SyDMB8D78p-a1 */
describe("Lesser Boon of Provocation — Level Locked", () => {
  proveLevelLockedBoon({ card: lesserBoonOfProvocation, threshold: 1, opponentRecollection: true });
});

/** @covers SyDMB8D78p-a2 */
/** @covers SyDMB8D78p-a3 */
for (const targetAlly of [true, false])
  it(`bestows only on an opponent's recollection and requires that ally to attack the other opponent's ${targetAlly ? "ally" : "champion"}`, () => {
    const { game, p, q, r, hero, other, bestow, command } = pantheon(lesserBoonOfProvocation, {
      level: 1,
      reserve: 3,
      zones: { field: copies(1) },
      second: { field: copies(1) },
      third: { field: copies(1) },
    });
    const attacker = q.card(woodlandSquirrels, { zone: "field" }),
      victim = r.card(targetAlly ? woodlandSquirrels : other, { zone: "field" });
    const targets = (ref = attacker, defender = r) => ({
      targets: { "required-attacker": [ref.objectId], "defending-opponent": [defender.id] },
    });
    expect(p.tryExecute(command(3, targets(p.card(woodlandSquirrels, { zone: "field" })))).ok).toBe(
      false,
    );
    advanceToPhase(game, q.id, "recollection");
    q.pass();
    r.pass();
    expect(game.state.opportunity?.holderId).toBe(p.id);
    for (const invalid of [
      targets(hero),
      targets(r.card(woodlandSquirrels, { zone: "field" })),
      targets(attacker, p),
      targets(attacker, q),
    ]) {
      const before = game.state;
      expect(p.tryExecute(command(3, invalid)).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    bestow(3, targets());
    advanceToMain(game, q.id);
    q.pass();
    r.pass();
    p.pass();
    expect(game.state.turn.phase).toBe("main");
    expect(() => q.declareAttack(attacker, hero)).toThrow();
    q.declareAttack(attacker, victim);
    game.resolveCombatWithoutRetaliation();
    advanceToPhase(game, q.id, "end");
    expect(
      game.state.turn.attackAttempts.some(
        (a) => a.attackerId === attacker.objectId && a.targetIds.includes(victim.objectId),
      ),
    ).toBe(true);
  });
