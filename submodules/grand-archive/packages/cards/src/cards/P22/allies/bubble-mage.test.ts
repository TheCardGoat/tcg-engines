import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { bubbleMage } from "./bubble-mage.ts";
import { it, expect } from "vitest";

/** @covers 0n0DM1T9gz-a1 */
for (const matching of [true, false])
  for (const ally of [true, false])
    it(`rests the chosen unit and adds one to each damage event only this turn, class=${matching}, ally=${ally}`, () => {
      const fixture = cardScenario(bubbleMage, {
        matching,
        reserve: 7,
        zones: { hand: [bubbleMage, ...damageSpells(1, 1, 1, 1)], "main-deck": copies(6) },
        opponent: { field: [giantTortoise, trainingSword], "main-deck": copies(6) },
      });
      const { game, p, q, object, activateFor } = fixture;
      const target = ally ? q.card(giantTortoise) : q.zone("field")[0]!,
        other = p.zone("field")[0]!;
      activateFor(bubbleMage, 3);
      passEffectsStack(game);
      announceTrigger(
        game,
        [target],
        [[q.card(trainingSword)], [], [target, other]],
        "target-unit",
      );
      passEffectsStack(game);
      expect(object(target).states.has("rested")).toBe(true);
      for (const n of [1, 2]) {
        dealSpellDamage(fixture, target, 1);
        expect(game.markedDamage(target.objectId)).toBe(n * (matching ? 2 : 1));
      }
      dealSpellDamage(fixture, other, 1);
      expect(game.markedDamage(other.objectId)).toBe(1);
      advanceToMain(game, p.id, game.state.turn.number);
      const before = game.markedDamage(target.objectId);
      dealSpellDamage(fixture, target, 1);
      expect(game.markedDamage(target.objectId)).toBe(before + 1);
    });
