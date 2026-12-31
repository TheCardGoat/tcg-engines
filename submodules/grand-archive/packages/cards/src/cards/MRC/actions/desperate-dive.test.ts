import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { desperateDive } from "./desperate-dive.ts";

/** @covers oz13xfpk9x-a1 */
describe("Desperate Dive — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: desperateDive, discount: 1 });
});

/** @covers oz13xfpk9x-a2 */
for (const water of [0, 1, 3])
  it(`sets the prevention to the controller's graveyard water count at resolution, water=${water}`, () => {
    const f = cardScenario(desperateDive, {
      matching: false,
      reserve: 7,
      zones: {
        hand: [desperateDive, ...damageSpells(2, 2)],
        graveyard: [blitzMage, ...copies(water, giantTortoise)],
        field: [giantTortoise],
      },
      opponent: { graveyard: [giantTortoise] },
    });
    const { game, p, q, object, activateFor, pay } = f,
      target = p.card(giantTortoise, { zone: "field" });
    expect(() =>
      p.activate(desperateDive, {
        reservePayment: pay(3),
        targets: { "target-1": [q.zone("field")[0]!.objectId] },
      }),
    ).toThrow();
    activateFor(desperateDive, 3, { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(object(target).states.has("distant")).toBe(true);
    dealSpellDamage(f, target, 2);
    dealSpellDamage(f, target, 2);
    expect(game.markedDamage(target.objectId)).toBe(4 - water);
  });
