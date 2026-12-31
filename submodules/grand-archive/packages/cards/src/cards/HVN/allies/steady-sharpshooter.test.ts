import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { hightail } from "../../PRD/actions/hightail.ts";
import { steadySharpshooter } from "./steady-sharpshooter.ts";
import { it, expect } from "vitest";

/** @covers yakyp6odw3-a1 */
for (const distant of [true, false])
  for (const count of [1, 2, 3])
    it(`banks aim across turns and spends all for separate Ranged bonuses, distant=${distant}, stored=${count}`, () => {
      const { p, q, game, object, pay } = cardScenario(steadySharpshooter, {
        reserve: 1,
        zones: { field: [steadySharpshooter], hand: [hightail], "main-deck": copies(7) },
        opponent: { "main-deck": copies(6) },
      });
      const attacker = p.card(steadySharpshooter),
        foe = q.zone("field")[0]!;
      for (let i = 1; i <= count; i++) {
        if (i === count && distant) {
          p.activate(hightail, {
            targets: { "target-1": [attacker.objectId] },
            reservePayment: pay(1),
          });
          passEffectsStack(game);
        }
        p.declareAttack(attacker, foe);
        passEffectsStack(game);
        expect(object(attacker).counters["named:aim"]).toBe(i);
        answerDecision(game, "resolve-optional-effect", i === count);
        passEffectsStack(game);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(i + (distant && i === count ? 2 * count : 0));
        if (i < count) advanceToMain(game, p.id, game.state.turn.number);
      }
      expect(object(attacker).counters["named:aim"] ?? 0).toBe(0);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(attacker)).some(
          (k) => k.name === "ranged",
        ),
      ).toBe(false);
    });
