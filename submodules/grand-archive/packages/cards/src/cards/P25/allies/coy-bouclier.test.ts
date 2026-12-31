import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { coyBouclier } from "./coy-bouclier.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers vo1qr9bkme-a1 */
describe("coyBouclier — level discount", () => {
  proveLevelActivationDiscount({
    card: coyBouclier,
    discount: 2,
    threshold: 2,
    classBonus: false,
    preparation: "ordinary",
  });
});

/** @covers vo1qr9bkme-a2 */
for (const matching of [true, false])
  for (const other of [true, false])
    it(`requires another friendly ally to impose Taunt, class=${matching}, other=${other}`, () => {
      const { p, q, game, object } = cardScenario(coyBouclier, {
        matching,
        firstPlayer: "playerTwo",
        zones: { field: [coyBouclier, trainingSword, ...(other ? [blitzMage] : [])] },
        opponent: { field: [giantTortoise] },
      });
      const unit = p.card(coyBouclier),
        foe = q.card(giantTortoise),
        hero = p.zone("field")[0]!,
        active = matching && other;
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(unit)).some(
          (k) => k.name === "taunt",
        ),
      ).toBe(active);
      if (active) expect(() => q.declareAttack(foe, hero)).toThrow();
      q.declareAttack(foe, active ? unit : hero);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(unit.objectId)).toBe(Number(active));
      expect(object(hero).damage).toBe(Number(!active));
    });
