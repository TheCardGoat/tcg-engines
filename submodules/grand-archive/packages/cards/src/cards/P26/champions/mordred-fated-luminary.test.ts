import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { mordredFatedLuminary } from "./mordred-fated-luminary.ts";
import { proveSameLevelChampion } from "../../../testing/same-level-champion.ts";

/** @covers KqBosnU7pU-a1 */
describe("Mordred, Fated Luminary — Lineage restriction", () => {
  proveChampionLineage({
    card: mordredFatedLuminary,
    lineageName: "Mordred",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers KqBosnU7pU-a2 */
describe("Mordred, Fated Luminary — same-base-level permission and draw", () => {
  proveSameLevelChampion(mordredFatedLuminary, "Mordred");
});

/** @covers KqBosnU7pU-a3 */
for (const active of [true, false])
  for (const memory of [true, false])
    it(`grants Floating Memory and Ephemerate only to the controller's Attack cards, active=${active}, memory=${memory}`, () => {
      const { p, q, game, object, activateFor, pay } = cardScenario(mordredFatedLuminary, {
        phase: memory ? "materialize" : "main",
        reserve: 3,
        lineage: [mordredFatedLuminary, ...(active ? [] : [lineageTestChampion("Other", 3)])],
        zones: { graveyard: [recklessSlash, giantTortoise], "material-deck": [slateWhetstone] },
        opponent: { graveyard: [recklessSlash] },
      });
      const attack = p.card(recklessSlash),
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        before = game.state;
      for (const other of [p.card(giantTortoise), q.card(recklessSlash)])
        expect(
          grandArchiveObjectActiveKeywords(game.program, game.state, object(other)).map(
            (k) => k.name,
          ),
        ).not.toContain("ephemerate");
      if (memory) {
        const materialize = () =>
          p.materialize(slateWhetstone, { floatingMemoryCardIds: [attack.objectId] });
        if (!active) {
          expect(materialize).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        materialize();
        passEffectsStack(game);
        expect(object(p.card(slateWhetstone)).zone).toBe("field");
      } else {
        const options = {
          activationMethod: "ephemerate" as const,
          attackAttackerId: hero.objectId,
        };
        if (!active) {
          expect(() => p.activate(attack, { ...options, reservePayment: pay(2) })).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        activateFor(attack, 2, options);
        expect(object(attack).states.has("ephemeral")).toBe(false);
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, foe.objectId, "Mordred grants Ephemerate");
        expect(object(attack).zone).toBe("intent");
        expect(object(attack).states.has("ephemeral")).toBe(true);
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(foe.objectId)).toBe(3);
      }
      expect(object(attack).zone).toBe("banishment");
      expect(object(attack).states.has("ephemeral")).toBe(false);
    });
