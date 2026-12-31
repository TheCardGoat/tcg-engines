import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { condensedSupernova } from "../../ALC/items/condensed-supernova.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { baubleOfScarcity } from "../../DTR/items/bauble-of-scarcity.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { convergeReflections } from "./converge-reflections.ts";
import { it, expect } from "vitest";

/** @covers TBVLLRPiwP-a1 */
/** @covers TBVLLRPiwP-a2 */
for (const cost of [trainingSword, combustiblePotion])
  for (const target of [trainingSword, combustiblePotion, baubleOfScarcity])
    it(`sacrifices a non-token item or weapon, draws for a destroyed Distortion, cost=${cost.slug}, target=${target.slug}`, () => {
      const { game, p, q, object, pay } = cardScenario(convergeReflections, {
        reserve: 2,
        zones: {
          field: [cost, giantTortoise, powercell],
          hand: [convergeReflections],
          "main-deck": [fireball],
        },
        opponent: { field: [target, giantTortoise, crystalOfArgus, condensedSupernova] },
      });
      const fuel = p.card(cost),
        victim = q.card(target);
      const activate = (refs: (typeof fuel)[], aim = victim) =>
        p.activate(convergeReflections, {
          reservePayment: pay(2),
          costSelections: [refs.map((c) => c.objectId)],
          targets: { "target-1": [aim.objectId] },
        });
      const top = p.zone("main-deck")[0]!,
        before = game.state;
      for (const illegal of [
        q.card(giantTortoise),
        q.card(crystalOfArgus),
        q.card(condensedSupernova),
      ])
        expect(() => activate([fuel], illegal)).toThrow();
      for (const wrong of [[], [victim], [p.card(giantTortoise)], [p.card(powercell)]]) {
        expect(() => activate(wrong)).toThrow();
        expect(game.state).toEqual(before);
      }
      activate([fuel]);
      expect(object(fuel).zone).toBe(cost === trainingSword ? "banishment" : "graveyard");
      expect(object(victim).zone).toBe("field");
      expect(p.zone("memory")).toHaveLength(2);
      passEffectsStack(game);
      expect(object(victim).zone).toBe(target === combustiblePotion ? "graveyard" : "banishment");
      expect(object(top).zone).toBe(target === baubleOfScarcity ? "memory" : "main-deck");
    });
