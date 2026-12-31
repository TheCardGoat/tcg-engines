import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { sunJianWolvesbane } from "./sun-jian-wolvesbane.ts";
import { it, expect } from "vitest";

/** @covers b23a85z88j-a2 */
for (const kind of ["beast", "other", "survives"])
  it(`draws into memory for a Beast kill only, ${kind}`, () => {
    const target =
      kind === "beast" ? grayWolf : kind === "other" ? woodlandSquirrels : giantTortoise;
    const { p, q, game, object } = cardScenario(sunJianWolvesbane, {
      zones: { field: [sunJianWolvesbane], "main-deck": copies(3) },
      opponent: { field: [target] },
    });
    const top = p.zone("main-deck")[0]!,
      victim = q.card(target);
    p.declareAttack(p.card(sunJianWolvesbane), victim);
    game.resolveCombatWithoutRetaliation();
    expect(object(victim).zone).toBe(kind === "survives" ? "field" : "graveyard");
    expect(object(top).zone).toBe(kind === "beast" ? "memory" : "main-deck");
  });

/** @covers b23a85z88j-a1 */
for (const beast of [true, false])
  it(`increases Sun Jian's own power while attacking a Beast and prevents retaliation, Beast=${beast}`, () => {
    const { game, p, q, object, stat } = cardScenario(sunJianWolvesbane, {
      level: 3,
      zones: { field: [sunJianWolvesbane], "main-deck": copies(5) },
      opponent: { field: [lavasoulTiger, giantTortoise] },
    });
    const source = p.card(sunJianWolvesbane),
      defender = q.card(beast ? lavasoulTiger : giantTortoise);
    expect(stat(source, "power")).toBe(2);
    p.declareAttack(source, defender);
    expect(stat(source, "power")).toBe(beast ? 4 : 2);
    for (let step = 0; game.state.combat && step < 32; step++) {
      if (currentDecision(game)?.kind === "choose-retaliators") {
        if (beast) {
          const before = game.state;
          expect(() => answerDecision(game, "choose-retaliators", [defender.objectId])).toThrow();
          expect(game.state).toEqual(before);
          answerDecision(game, "choose-retaliators", []);
        } else answerDecision(game, "choose-retaliators", [defender.objectId]);
      } else {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(wait.kind);
        game.player(wait.playerId).pass();
      }
    }
    expect(game.state.combat).toBeFalsy();
    expect(stat(source, "power")).toBe(2);
    expect(game.markedDamage(defender.objectId)).toBe(beast ? 4 : 2);
    expect(game.markedDamage(source.objectId)).toBe(beast ? 0 : 1);
    expect(object(defender).states.has("rested")).toBe(!beast);
  });
