import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { suffocatingAsh } from "./suffocating-ash.ts";

/** @covers d6xkecLJ5S-a1 */
describe("Suffocating Ash — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({
    card: suffocatingAsh,
    discount: 2,
    preparation: "stack-target",
  });
});

/** @covers d6xkecLJ5S-a2 */
for (const level of [0, 2, 4])
  for (const accept of [true, false])
    it(`offers 3 plus caster level damage to the targeted controller, level=${level}, accept=${accept}`, () => {
      const { p, q, game, object, pay } = cardScenario(suffocatingAsh, {
        level,
        firstPlayer: "playerTwo",
        reserve: 2,
        zones: { hand: [suffocatingAsh] },
        opponentChampion: enableAllTestElements(lineageTestChampion("Other", 0)),
        opponent: { hand: [waterBarrier, flickeringCinder, ...copies(4)] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      const payment = (n: number) =>
        q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      q.activate(waterBarrier, { reservePayment: payment(3) });
      passEffectsStack(game);
      q.activate(flickeringCinder, {
        reservePayment: payment(1),
        targets: { "target-1": [hero.objectId] },
      });
      q.pass();
      const original = game.state.stack.at(-1)!;
      p.activate(suffocatingAsh, {
        reservePayment: pay(1),
        targets: { "target-stack-item": [original.id] },
      });
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({
        kind: "resolve-optional-effect",
        playerId: q.id,
      });
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      expect(object(foe).damage).toBe(accept ? 3 + level : 0);
      expect(object(hero).damage).toBe(Number(accept));
      expect(
        game.state.eventHistory.some(
          (event) => event.type === "stack-item-negated" && event.item.id === original.id,
        ),
      ).toBe(!accept);
    });
