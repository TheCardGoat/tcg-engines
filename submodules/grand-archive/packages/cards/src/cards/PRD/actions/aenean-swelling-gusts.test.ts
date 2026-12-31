import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { aeneanSwellingGusts } from "./aenean-swelling-gusts.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { proveClassLevelDrawBonus } from "../../../testing/class-level-draw-bonus.ts";

/** @covers nbznVwdylT-a1 */
describe("aeneanSwellingGusts — level discount", () => {
  proveLevelActivationDiscount({
    card: aeneanSwellingGusts,
    discount: 2,
    threshold: 3,
    classBonus: true,
    preparation: "ordinary",
  });
});

/** @covers nbznVwdylT-a3 */
describe("aeneanSwellingGusts class and level draw bonus", () => {
  proveClassLevelDrawBonus(aeneanSwellingGusts, 5, "gusts");
});

/** @covers nbznVwdylT-a2 */
for (const n of [0, 1, 3])
  it(`counts friendly Wind objects including the champion, other Wind allies=${n}`, () => {
    const { game, p, q, pay, object } = cardScenario(aeneanSwellingGusts, {
      reserve: 4,
      zones: {
        hand: [aeneanSwellingGusts],
        field: [giantTortoise, ...copies(n, galesMare)],
        graveyard: [galesMare],
      },
      opponent: { field: [galesMare] },
    });
    const target = q.zone("field")[0]!;
    p.activate(aeneanSwellingGusts, {
      reservePayment: pay(4),
      targets: { "target-1": [target.objectId] },
    });
    passEffectsStack(game);
    expect(object(target).damage).toBe(n + 1);
  });
