import { advanceToMain, advanceToPhase } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { extortionScheme } from "../../DOA/actions/extortion-scheme.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfInari } from "./greater-boon-of-inari.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers ozltjoTDQe-a1 */
describe("greater-boon-of-inari class and base-level locks", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfInari,
    threshold: 2,
    classLocked: true,
    chooseNone: true,
  });
});

/** @covers ozltjoTDQe-a2 */
/** @covers ozltjoTDQe-a3 */
for (const championTarget of [true, false])
  it(`gains agility once at slow speed and applies the attack bonus only against champions, champion=${championTarget}`, () => {
    const { game, p, q, hero, other, boon, object, pay, pass, answer, bestow } = pantheon(
      greaterBoonOfInari,
      {
        level: 2,
        reserve: 7,
        zones: { field: [trainingSword], hand: [extortionScheme, extortionScheme] },
        second: { field: copies(1) },
      },
    );
    const use = () => p.activateAbility(boon, "ozltjoTDQe-a3");
    bestow(3);
    expect(use).toThrow();
    for (let i = 0; i < 2; i++) {
      p.activate(p.cards(extortionScheme, { zone: "hand" })[0]!, {
        reservePayment: pay(2),
        targets: { "target-1": [] },
      });
      expect(use).toThrow();
      pass();
    }
    expect(object(hero).counters.preparation).toBe(2);
    use();
    expect(object(hero).counters.preparation).toBe(1);
    pass();
    expect(game.state.players[p.id]!.states.agility).toBe(true);
    expect(use).toThrow();
    const target = q.card(championTarget ? other : woodlandSquirrels, { zone: "field" });
    p.declareAttack(hero, target, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(q.card(pantheonBarrier)).counters.durability).toBe(championTarget ? 3 : 5);
    advanceToPhase(game, p.id, "end");
    pass();
    const returned = p.zone("memory").slice(0, 3);
    expect(() => answer(returned.slice(1).map((c) => c.objectId))).toThrow();
    answer(returned.map((c) => c.objectId));
    expect(p.zone("hand")).toEqual(returned);
    advanceToMain(game, p.id);
    expect(game.state.players[p.id]!.states.agility).toBeFalsy();
    use();
    pass();
    expect(object(hero).counters.preparation ?? 0).toBe(0);
  });
