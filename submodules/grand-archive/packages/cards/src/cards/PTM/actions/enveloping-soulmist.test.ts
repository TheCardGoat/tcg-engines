import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { envelopingSoulmist } from "./enveloping-soulmist.ts";
import { it, expect } from "vitest";

/** @covers kYG1EDltdI-a1 */
/** @covers kYG1EDltdI-a2 */
for (const matching of [true, false])
  for (const awake of [true, false])
    it(`prices an awake champion and grants temporary stealth plus lasting preparation, class=${matching}, awake=${awake}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(envelopingSoulmist, {
        matching,
        reserve: 5,
        zones: { hand: [envelopingSoulmist], field: [trainingSword] },
        opponent: { "main-deck": copies(2) },
      });
      const hero = p.zone("field")[0]!,
        stealth = () =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(hero)).some(
            (k) => k.name === "stealth",
          );
      if (!awake) {
        p.declareAttack(hero, q.zone("field")[0]!, { weaponIds: [p.card(trainingSword).objectId] });
        game.resolveCombatWithoutRetaliation();
      }
      expect(object(hero).states.has("rested")).toBe(!awake);
      activateFor(envelopingSoulmist, matching && awake ? 2 : 4);
      expect(stealth()).toBe(false);
      passEffectsStack(game);
      expect(stealth()).toBe(true);
      expect(object(hero).counters.preparation).toBe(1);
      advanceToMain(game, q.id);
      expect(stealth()).toBe(false);
      expect(object(hero).counters.preparation).toBe(1);
    });
