import { curseScenario } from "../../../testing/curse-scenario.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { revenantsScourge } from "./revenants-scourge.ts";
import { it, expect } from "vitest";

/** @covers r5a3pmmloe-a1 */
for (const matching of [true, false])
  for (const hostile of [0, 1])
    for (const champ of [true, false])
      it(`wakes and draws only from a cursed champion hit, matching=${matching}, cursed=${hostile}, champion=${champ}`, () => {
        const { game, p, q, hero, foe, pay, object } = curseScenario(revenantsScourge, {
          matching,
          hostile,
          friendly: 1 - hostile,
          reserve: 1,
          zones: { hand: [revenantsScourge], "main-deck": copies(2) },
          opponent: { field: [giantTortoise] },
        });
        const top = p.zone("main-deck")[0]!,
          target = champ ? foe : q.card(giantTortoise);
        p.activate(revenantsScourge, { attackAttackerId: hero.objectId, reservePayment: pay(1) });
        passEffectsStack(game);
        expect(object(hero).states.has("rested")).toBe(true);
        declareResolvedAttack(game, hero.objectId, target.objectId, "resolve Scourge");
        game.resolveCombatWithoutRetaliation();
        const success = matching && hostile === 1 && champ;
        expect(object(top).zone).toBe(success ? "hand" : "main-deck");
        expect(object(hero).states.has("rested")).toBe(!success);
        expect(game.markedDamage(target.objectId)).toBe(4);
      });
