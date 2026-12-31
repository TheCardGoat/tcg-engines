import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { constellaryPredomination } from "./constellary-predomination.ts";
import { it, expect } from "vitest";

/** @covers Z1L77xhMcC-a1 */
for (const diana of [true, false])
  for (const charges of [2, 3, 4])
    it(`grants a lasting wake and glimpse for attacks with three or more intents, Diana=${diana}, loaded=${charges}`, () => {
      const { game, p, q, object, pay } = cardScenario(constellaryPredomination, {
        matching: false,
        name: diana ? "Diana" : "Other",
        reserve: 12,
        zones: {
          field: [trivariateDream],
          hand: [constellaryPredomination, ...copies(charges, resonantAether)],
          "main-deck": copies(10),
        },
        opponent: { "main-deck": copies(4) },
      });
      const weapon = p.card(trivariateDream),
        hero = p.zone("field")[0]!;
      p.activate(constellaryPredomination, { reservePayment: pay(8) });
      passEffectsStack(game);
      if (diana) reorderGlimpse(game, p.id, 8);
      expect(game.state.decision).toBeNull();
      advanceToMain(game, p.id, game.state.turn.number);
      for (const charge of p.cards(resonantAether)) {
        p.activate(charge, { reservePayment: pay(1) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
        passEffectsStack(game);
      }
      p.declareAttack(hero, q.zone("field")[0]!, { weaponIds: [weapon.objectId] });
      expect(p.zone("intent")).toHaveLength(charges);
      expect(object(hero).states.has("rested")).toBe(true);
      passEffectsStack(game);
      const active = diana && charges >= 3;
      if (active) reorderGlimpse(game, p.id, 4);
      expect(object(hero).states.has("rested")).toBe(!active);
      game.resolveCombatWithoutRetaliation();
    });
