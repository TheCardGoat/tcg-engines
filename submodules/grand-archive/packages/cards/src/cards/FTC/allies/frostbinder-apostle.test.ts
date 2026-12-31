import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { frostbinderApostle } from "./frostbinder-apostle.ts";
import { it, expect } from "vitest";

/** @covers x7u6wzh973-a2 */
for (const level of [1, 2, 3])
  for (const lethal of [true, false])
    it(`reduces only an enemy rested ally's life for the turn, level=${level}, lethal=${lethal}`, () => {
      const { p, q, game, stat, object, activateFor } = cardScenario(frostbinderApostle, {
        level,
        firstPlayer: "playerTwo",
        reserve: 4,
        zones: { hand: [frostbinderApostle], field: [giantTortoise], "main-deck": copies(5) },
        opponent: { field: [blitzMage, giantTortoise], "main-deck": copies(5) },
      });
      const target = q.card(lethal ? blitzMage : giantTortoise),
        awake = q.card(lethal ? giantTortoise : blitzMage);
      q.declareAttack(target, p.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      advanceToMain(game, p.id);
      expect(object(target).states.has("rested")).toBe(true);
      activateFor(frostbinderApostle, 3);
      passEffectsStack(game);
      if (level >= 2) {
        announceTrigger(
          game,
          [target],
          [[], [p.card(giantTortoise)], [awake], [q.zone("field")[0]!]],
        );
        passEffectsStack(game);
      }
      if (level >= 2 && lethal) {
        expect(object(target).zone).toBe("graveyard");
        return;
      }
      expect(stat(target, "life")).toBe(lethal ? 1 : level >= 2 ? 2 : 6);
      advanceToMain(game, q.id);
      expect(stat(target, "life")).toBe(lethal ? 1 : 6);
    });
