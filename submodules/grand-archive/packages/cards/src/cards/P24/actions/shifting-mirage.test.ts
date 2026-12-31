import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { shiftingMirage } from "./shifting-mirage.ts";
import { proveTristanShadowSummon } from "../../../testing/tristan-shadow-summon.ts";

/** @covers hmjr33ijq6-a1 */
describe("Shifting Mirage — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: shiftingMirage, discount: 1 });
});
/** @covers hmjr33ijq6-a3 */
describe("shifting-mirage — Tristan summon", () =>
  proveTristanShadowSummon(shiftingMirage, 3, false));

/** @covers hmjr33ijq6-a2 */
for (const accept of [true, false])
  it(`grants stealth to the champion only for this turn unless the opponent pays two, paid=${accept}`, () => {
    const { game, p, q, object, pay } = cardScenario(shiftingMirage, {
      firstPlayer: "playerTwo",
      reserve: 2,
      zones: { hand: [shiftingMirage], field: [giantTortoise], "main-deck": copies(3) },
      opponent: { field: [giantTortoise], hand: copies(3), "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(giantTortoise);
    const stealth = (ref: typeof hero) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "stealth",
      );
    q.pass();
    p.activate(shiftingMirage, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-payment", playerId: q.id });
    answerDecision(
      game,
      "resolve-effect-payment",
      accept
        ? {
            reservePayment: q
              .zone("hand")
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          }
        : false,
    );
    passEffectsStack(game);
    expect([stealth(hero), stealth(ally)]).toEqual([!accept, false]);
    if (!accept) expect(() => q.declareAttack(giantTortoise, hero)).toThrow();
    q.declareAttack(giantTortoise, accept ? hero : ally);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(Number(accept));
    advanceToMain(game, p.id);
    expect(stealth(hero)).toBe(false);
  });
