import { resolveWithRetaliator } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { hardyVeteran } from "./hardy-veteran.ts";
import { it, expect } from "vitest";

/** @covers VmCVxy9J9J-a2 */
for (const matching of [true, false])
  for (const weapon of [true, false])
    it(`gets three extra power only on retaliation with a friendly weapon and matching class, ${weapon}, class=${matching}`, () => {
      const { game, p, q, stat } = cardScenario(hardyVeteran, {
        matching,
        firstPlayer: "playerTwo",
        zones: { field: [hardyVeteran, ...(weapon ? [trainingSword] : [])] },
        opponent: { field: [giantTortoise, trainingSword] },
      });
      const ally = p.card(hardyVeteran),
        attacker = q.card(giantTortoise);
      expect(stat(ally, "power")).toBe(1);
      q.declareAttack(attacker, ally);
      resolveWithRetaliator(game, ally);
      expect(game.markedDamage(attacker.objectId)).toBe(matching && weapon ? 4 : 1);
      expect(stat(ally, "power")).toBe(1);
    });
