import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { spiritShard } from "../../MRC/tokens/spirit-shard.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { vacuousServant } from "../../DTR/tokens/vacuous-servant.ts";
import { describe, it, expect } from "vitest";
import { immaterialDissolution } from "./immaterial-dissolution.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers 55d9w9uuvq-a1 */
describe("immaterialDissolution — level discount", () => {
  proveLevelActivationDiscount({
    card: immaterialDissolution,
    discount: 1,
    threshold: 2,
    classBonus: false,
    preparation: "ordinary",
  });
});

/** @covers 55d9w9uuvq-a2 */
for (const count of [0, 1, 2, 3])
  it(`enforces three non-regalia tokens and four total reserve across both players, count=${count}`, () => {
    const summon = entryConditionResponse("targets", {
      kind: "sequence",
      effects: [
        { kind: "summon", object: "Vacuous Servant", controller: "controller", amount: 1 },
        { kind: "summon", object: "Powercell", controller: "opponent", amount: 4 },
        { kind: "summon", object: "Spirit Shard", controller: "opponent", amount: 1 },
      ],
    });
    const { game, p, q, object, pay } = cardScenario(immaterialDissolution, {
      reserve: 4,
      definitions: [vacuousServant, powercell, spiritShard],
      zones: { hand: [summon, immaterialDissolution], field: [blitzMage, trainingSword] },
    });
    p.activate(summon);
    passEffectsStack(game);
    const two = p.card(vacuousServant),
      ones = q.cards(powercell),
      three = q.card(spiritShard);
    const cast = (targets: readonly (typeof two)[]) =>
      p.activate(immaterialDissolution, {
        reservePayment: pay(4),
        targets: { "target-1": targets.map((c) => c.objectId) },
      });
    const before = game.state;
    expect(ones).toHaveLength(4);
    for (const wrong of [
      [p.card(blitzMage)],
      [p.card(trainingSword)],
      [two, three],
      [two, two],
      ones,
    ])
      expect(() => cast(wrong)).toThrow();
    expect(game.state).toEqual(before);
    const selected = count === 2 ? [three, ones[0]!] : [two, ones[0]!, ones[1]!].slice(0, count);
    cast(selected);
    for (const ref of selected) expect(object(ref).zone).toBe("field");
    passEffectsStack(game);
    for (const ref of [two, three, ...ones])
      expect(Boolean(object(ref))).toBe(!selected.includes(ref));
  });
