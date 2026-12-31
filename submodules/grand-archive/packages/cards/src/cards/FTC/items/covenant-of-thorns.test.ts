import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { idleFatestone } from "../../HVN/items/idle-fatestone.ts";
import { shatterTheBrittle } from "../../P25/actions/shatter-the-brittle.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { covenantOfThorns } from "./covenant-of-thorns.ts";
import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";

/** @covers 1vt1cn1tzg-a2 */
describe("Covenant of Thorns — Link", () => {
  proveIntrinsicLink({
    card: covenantOfThorns,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers 1vt1cn1tzg-a1 */
describe("covenantOfThorns — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(covenantOfThorns, true);
});

/** @covers 1vt1cn1tzg-a3 */
it("redirects damage only from its controller's champion to the linked ally while the Link exists", () => {
  const f = cardScenario(covenantOfThorns, {
    phase: "materialize",
    reserve: 9,
    zones: {
      "material-deck": [covenantOfThorns],
      field: [giantTortoise, grayWolf, idleFatestone],
      hand: [...damageSpells(2, 2, 1, 1), shatterTheBrittle],
      "main-deck": copies(3),
    },
  });
  const { game, p, q, object, pay } = f;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!,
    host = p.card(giantTortoise),
    other = p.card(grayWolf);
  p.materialize(covenantOfThorns, { targets: { "intrinsic-link-target": [host.objectId] } });
  passEffectsStack(game);
  advanceToMain(game, p.id);
  dealSpellDamage(f, hero, 2);
  expect(object(hero).damage).toBe(0);
  expect(game.markedDamage(host.objectId)).toBe(2);
  dealSpellDamage(f, foe, 1);
  dealSpellDamage(f, other, 1);
  expect(object(foe).damage).toBe(1);
  expect(game.markedDamage(other.objectId)).toBe(1);
  expect(game.markedDamage(host.objectId)).toBe(2);
  p.activate(shatterTheBrittle, {
    targets: { "target-1": [p.card(covenantOfThorns).objectId] },
    reservePayment: pay(2),
  });
  passEffectsStack(game);
  expect(object(p.card(covenantOfThorns)).zone).toBe("banishment");
  dealSpellDamage(f, hero, 2);
  expect(object(hero).damage).toBe(2);
  expect(game.markedDamage(host.objectId)).toBe(2);
});
