import { resolveWithRetaliator } from "../../../testing/decisions.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { tyrannicalDenigration } from "./tyrannical-denigration.ts";
import { proveKindle } from "../../../testing/kindle.ts";

/** @covers OjOcXBiO0b-a1 */
describe("Tyrannical Denigration — Kindle", () => {
  proveKindle(tyrannicalDenigration, 7);
});

/** @covers OjOcXBiO0b-a2 */
for (const matching of [true, false])
  it(`allows retaliation only without the matching class, class=${matching}`, () => {
    const { game, q, attack, hero, foe, object } = attackScenario(tyrannicalDenigration, 7, {
      matching,
      opponent: { field: [giantTortoise] },
    });
    const target = q.card(giantTortoise);
    attack(target);
    if (!matching) resolveWithRetaliator(game, target);
    else
      for (let i = 0; i < 64 && game.state.combat; i++) {
        const wait = game.waitState();
        expect(game.state.decision?.kind).not.toBe("choose-retaliators");
        if (wait.kind !== "opportunity") throw new Error(wait.kind);
        game.player(wait.playerId).pass();
      }
    expect(game.state.combat).toBeNull();
    expect(object(target).zone).toBe(matching ? "graveyard" : "field");
    expect(object(hero).damage).toBe(matching ? 0 : 1);
    expect(object(foe).damage).toBe(0);
  });
for (const matching of [true, false])
  it(`adds four power only for a matching class, class=${matching}`, () => {
    const { game, attack, foe, object } = attackScenario(tyrannicalDenigration, 7, { matching });
    attack();
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 8 : 4);
  });
