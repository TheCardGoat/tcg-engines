import { arcaneSight } from "../../DOA/actions/arcane-sight.ts";
import {
  advanceToMain,
  passEffectsStack,
  resolveWithRetaliator,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { flamebreakChorus } from "./flamebreak-chorus.ts";

/** @covers yky280mtts-a1 */
describe("Flamebreak Chorus Fast Activation", () => {
  proveClassBonusFastActivation(flamebreakChorus, "ally");
});

/** @covers yky280mtts-a2 */
for (const level of [0, 3])
  for (const defending of [true, false])
    it(`wakes and adds LV only to the defending ally, level=${level}, defending=${defending}`, () => {
      const { p, q, game, pay, object, stat } = cardScenario(flamebreakChorus, {
        level,
        reserve: 2,
        zones: {
          field: [giantTortoise, productionCrawldroid],
          hand: [flamebreakChorus, arcaneSight],
          "main-deck": copies(5),
        },
        opponent: { field: [giantTortoise], "main-deck": copies(4) },
      });
      const target = p.card(giantTortoise),
        foe = q.zone("field")[0]!,
        attacker = q.card(giantTortoise);
      p.declareAttack(target, foe);
      game.resolveCombatWithoutRetaliation();
      advanceToMain(game, q.id);
      q.declareAttack(attacker, defending ? target : p.card(productionCrawldroid));
      q.pass();
      expect(object(target).states.has("rested")).toBe(true);
      p.activate(flamebreakChorus, {
        targets: { "target-1": [target.objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      expect(object(target).states.has("rested")).toBe(!defending);
      expect(stat(target, "power")).toBe(3 + (defending ? level : 0));
      q.pass();
      p.activate(arcaneSight);
      passEffectsStack(game);
      expect(stat(p.zone("field")[0]!, "level")).toBe(level + 1);
      expect(stat(target, "power")).toBe(3 + (defending ? level : 0));
      if (defending) resolveWithRetaliator(game, target);
      else game.resolveCombatWithoutRetaliation();
      expect(object(attacker).zone).toBe(defending && level === 3 ? "graveyard" : "field");
      if (!level || !defending)
        expect(game.markedDamage(attacker.objectId)).toBe(defending ? 3 : 0);
      advanceToMain(game, p.id);
      expect(stat(target, "power")).toBe(1);
    });
