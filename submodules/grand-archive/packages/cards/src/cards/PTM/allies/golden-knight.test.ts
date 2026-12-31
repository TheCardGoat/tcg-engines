import { cardScenario } from "../../../testing/card-scenario.ts";
import { utherIllustriousKing } from "../../EVP/allies/uther-illustrious-king.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { goldenKnight } from "./golden-knight.ts";
import { it, expect } from "vitest";

/** @covers dJlNMQ5rWP-a1 */
for (const bonus of [true, false])
  for (const target of [giantTortoise, hydroguardRetainer, utherIllustriousKing])
    it(`checks the defender for Intercept or Taunt only while attacking, Alice=${bonus}, target=${target.slug}`, () => {
      const { game, p, q, stat } = cardScenario(goldenKnight, {
        name: bonus ? "Alice" : "Other",
        zones: { field: [goldenKnight] },
        opponent: { field: [target] },
      });
      const knight = p.card(goldenKnight);
      expect(stat(knight, "power")).toBe(2);
      p.declareAttack(knight, q.card(target));
      expect(stat(knight, "power")).toBe(bonus && target !== giantTortoise ? 3 : 2);
      game.resolveCombatWithoutRetaliation();
      expect(stat(knight, "power")).toBe(2);
    });
