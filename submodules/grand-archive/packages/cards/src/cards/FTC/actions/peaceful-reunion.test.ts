import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { peacefulReunion } from "./peaceful-reunion.ts";
import { it, expect } from "vitest";

/** @covers wr42i6eifn-a1 */
for (const branch of ["opponent", "self", "already attacked", "last turn"])
  it(`checks our declaration history, forbids attacks by both named players and expires before our next main, ${branch}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(peacefulReunion, {
      reserve: 5,
      zones: { hand: [peacefulReunion], field: [blitzMage, galesMare], "main-deck": copies(6) },
      opponent: { field: [blitzMage], "main-deck": copies(6) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      source = p.card(peacefulReunion);
    if (branch === "already attacked" || branch === "last turn") {
      p.declareAttack(blitzMage, foe);
      game.resolveCombatWithoutRetaliation();
      if (branch === "already attacked") {
        const before = game.state;
        expect(() =>
          p.activate(peacefulReunion, {
            reservePayment: pay(4),
            targets: { "target-player": [q.id] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      advanceToMain(game, p.id, game.state.turn.number);
    }
    activateFor(peacefulReunion, 4, {
      targets: { "target-player": [branch === "self" ? p.id : q.id] },
    });
    passEffectsStack(game);
    expect(object(source).zone).toBe("banishment");
    expect(() => p.declareAttack(galesMare, foe)).toThrow();
    advanceToMain(game, q.id);
    if (branch === "self") {
      q.declareAttack(blitzMage, hero);
      game.resolveCombatWithoutRetaliation();
    } else expect(() => q.declareAttack(blitzMage, hero)).toThrow();
    advanceToMain(game, p.id);
    p.declareAttack(galesMare, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "last turn" ? 5 : 2);
  });
