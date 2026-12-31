import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { memoriteObelith } from "../../PTM/tokens/memorite-obelith.ts";
import { describe, it, expect } from "vitest";
import { protectHerAtAllCosts } from "./protect-her-at-all-costs.ts";
import { proveChampionActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers OzNHncAfFJ-a1 */
describe("protectHerAtAllCosts — named champion discount", () => {
  proveChampionActivationDiscount({
    card: protectHerAtAllCosts,
    discount: 2,
    lineageName: "Merlin",
  });
});

/** @covers OzNHncAfFJ-a2 */
for (const change of [true, false])
  it(`summons the two-counter token before deciding to redirect, change=${change}`, () => {
    const { game, p, q, pay, stat, object } = cardScenario(protectHerAtAllCosts, {
      firstPlayer: "playerTwo",
      name: "Merlin",
      reserve: 3,
      definitions: [memoriteObelith],
      zones: { hand: [protectHerAtAllCosts] },
      opponent: { field: [woodlandSquirrels] },
    });
    const hero = p.zone("field")[0]!;
    q.declareAttack(woodlandSquirrels, hero);
    q.pass();
    p.activate(protectHerAtAllCosts, { reservePayment: pay(3) });
    passEffectsStack(game);
    const token = p.card(memoriteObelith);
    expect(object(token).counters["named:sheen"]).toBe(2);
    expect(stat(token, "life")).toBe(3);
    expect(game.state.combat?.targetIds).toEqual([hero.objectId]);
    answerDecision(game, "resolve-optional-effect", change);
    passEffectsStack(game);
    expect(game.state.combat?.targetIds).toEqual([(change ? token : hero).objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(change ? 0 : 1);
    expect(game.markedDamage(token.objectId)).toBe(change ? 1 : 0);
  });
