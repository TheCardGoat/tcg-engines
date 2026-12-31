import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { lancelotGoliathOfAesa } from "./lancelot-goliath-of-aesa.ts";
import { proveClassLevelAllyStats } from "../../../testing/class-level-ally-stats.ts";

/** @covers w9n0wpbhig-a2 */
describe("lancelotGoliathOfAesa — Class Bonus level stats", () => {
  proveClassLevelAllyStats(lancelotGoliathOfAesa, 0, 2);
});

/** @covers w9n0wpbhig-a3 */
for (const branch of ["pay", "decline", "short"])
  it(`pays three reserve on attack for +3 through the turn, ${branch}`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(lancelotGoliathOfAesa, {
      reserve: branch === "short" ? 2 : 4,
      zones: { field: [lancelotGoliathOfAesa] },
      opponent: { "main-deck": copies(4) },
    });
    const ally = p.card(lancelotGoliathOfAesa),
      foe = q.zone("field")[0]!;
    p.declareAttack(ally, foe);
    passEffectsStack(game);
    if (branch === "short") {
      const before = game.state;
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow(
        /fully performed/iu,
      );
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    } else {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
      if (branch === "pay") {
        for (const n of [2, 4])
          expect(() =>
            answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
          ).toThrow();
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(3) });
        passEffectsStack(game);
      }
    }
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("memory")).toHaveLength(branch === "pay" ? 3 : 0);
    expect(object(foe).damage).toBe(branch === "pay" ? 5 : 2);
    expect(stat(ally, "power")).toBe(branch === "pay" ? 5 : 2);
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(2);
  });
