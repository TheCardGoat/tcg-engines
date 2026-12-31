import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { piquantShieldbearer } from "../../RDO/allies/piquant-shieldbearer.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { crosswindCuts } from "./crosswind-cuts.ts";

/** @covers S0YCKJcU5e-a1 */
describe("Crosswind Cuts — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: crosswindCuts, discount: 2 });
});

/** @covers S0YCKJcU5e-a2 */
it("preserves Taunt before the champion in a resolved attack declaration", () => {
  const { p, q, game, pay } = cardScenario(crosswindCuts, {
    reserve: 3,
    zones: { hand: [crosswindCuts] },
    opponent: { field: [piquantShieldbearer] },
  });
  const attackerId = p.zone("field")[0]!.objectId;
  const champion = q.zone("field")[0]!.objectId;
  const guard = q.card(piquantShieldbearer).objectId;
  p.activate(crosswindCuts, { reservePayment: pay(3), attackAttackerId: attackerId });
  passEffectsStack(game);
  const before = game.state;
  const wrongOrder = { attackerId, targetIds: [champion, guard] };
  expect(() => answerDecision(game, "declare-resolved-attack", wrongOrder)).toThrow();
  expect(game.state).toEqual(before);
  const answer = { attackerId, targetIds: [guard, champion] };
  const options = game.legalCommands(p.id).map(({ command }) => command);
  expect(options).toContainEqual(expect.objectContaining({ move: "answer-decision", answer }));
  answerDecision(game, "declare-resolved-attack", answer);
  game.resolveCombatWithoutRetaliation();
  expect([guard, champion].map((id) => game.markedDamage(id))).toEqual([2, 2]);
});

for (const extra of [true, false])
  it(`permits up to one additional defender, extra=${extra}`, () => {
    const { p, q, game, pay } = cardScenario(crosswindCuts, {
      reserve: 3,
      zones: { hand: [crosswindCuts] },
      opponent: { field: copies(2, giantTortoise) },
    });
    const hero = p.zone("field")[0]!,
      [first, second, third] = q.zone("field");
    p.activate(crosswindCuts, { reservePayment: pay(3), attackAttackerId: hero.objectId });
    passEffectsStack(game);
    const declare = (targets: (typeof first)[]) =>
      answerDecision(game, "declare-resolved-attack", {
        attackerId: hero.objectId,
        targetIds: targets.map((r) => r!.objectId),
      });
    for (const invalid of [[first, second, third], [first, first], []])
      expect(() => declare(invalid)).toThrow();
    declare(extra ? [first, second] : [first]);
    game.resolveCombatWithoutRetaliation();
    expect([first, second, third].map((c) => game.markedDamage(c!.objectId))).toEqual([
      2,
      extra ? 2 : 0,
      0,
    ]);
  });
