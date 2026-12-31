import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st11PoorlyPlannedOffensive013 } from "./013-poorly-planned-offensive.ts";

/** @behavioral-proof complete */
describe("Poorly Planned Offensive (ST11-013)", () => {
  describeCommandLimits(st11PoorlyPlannedOffensive013, 4, 2, "both");
  describe("【Burst】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand.", () => {
    function burst() {
      const game = GundamTestEngine.create(
        {
          play: [
            createMockUnit({ ap: 2, hp: 3 }),
            { card: createMockUnit({ hp: 4 }), damage: 1, exhausted: true },
            createMockUnit({ hp: 3 }),
          ],
        },
        { shieldArea: [st11PoorlyPlannedOffensive013], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        deck = op.deckCount();
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [ids[0]!]);
      return { p, op, ids, deck };
    }
    it.each([0, 1])("selects enemy %i on Burst without drawing", (i) => {
      const { p, op, ids, deck } = burst();
      answerOptional(op, true);
      chooseSingleTarget(op, p, ids.slice(0, 2), ids[i]!, [ids[2]!]);
      expect(p.getHand()).toEqual([ids[i]]);
      expect(op.getHand()).toEqual([]);
      expect(op.deckCount()).toBe(deck);
      expect(op.getCardZone(st11PoorlyPlannedOffensive013)).toBe(`trash:${PLAYER_TWO}`);
    });
    it("leaves all Units in play when the Burst is declined", () => {
      const { p, op, ids } = burst();
      answerOptional(op, false);
      expect(p.getCardsInZone("battleArea")).toEqual(ids);
      expect(op.getCardZone(st11PoorlyPlannedOffensive013)).toBe(`trash:${PLAYER_TWO}`);
    });
  });
  describe("【Main】/【Action】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand. If you do, draw 1.", () => {
    it.each([false, true])(
      "draws after a rested enemy at 3 HP or less returns (Action step %s)",
      (action) => {
        const { next, deck } = drawFixture(5);
        const game = GundamTestEngine.create(
          {
            hand: [st11PoorlyPlannedOffensive013],
            resourceArea: [...activeResources(2), ...restedResources(2)],
            deck,
            play: [{ card: createMockUnit({ hp: 2 }), exhausted: true }],
          },
          {
            play: [
              { card: createMockUnit({ hp: 2 }), exhausted: true },
              { card: createMockUnit({ hp: 4 }), damage: 1, exhausted: true },
              { card: createMockUnit({ hp: 4 }), exhausted: true },
              createMockUnit({ hp: 1 }),
            ],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        if (action) {
          expectSuccess(p.passPhase());
          expectSuccess(op.passActionStep());
        }
        expectSuccess(p.playCommand(st11PoorlyPlannedOffensive013));
        const target = ids[action ? 1 : 0]!;
        expect(p.deckCount()).toBe(5);
        chooseSingleTarget(p, op, ids.slice(0, 2), target, [
          ...ids.slice(2),
          p.getCardsInZone("battleArea")[0]!,
        ]);
        expect(op.getHand()).toEqual([target]);
        expect(visibleNumbers(p, "hand")).toEqual([next.cardNumber]);
        expect(p.deckCount()).toBe(4);
      },
    );
    it("does not play or draw with only active or high-HP enemies", () => {
      const game = GundamTestEngine.create(
        { hand: [st11PoorlyPlannedOffensive013], resourceArea: activeResources(4), deck: 4 },
        { play: [createMockUnit({ hp: 2 }), { card: createMockUnit({ hp: 4 }), exhausted: true }] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        deck = p.deckCount();
      expectFailure(p.playCommand(st11PoorlyPlannedOffensive013), "NO_LEGAL_TARGETS");
      expect(p.deckCount()).toBe(deck);
      expect(p.getCardZone(st11PoorlyPlannedOffensive013)).toBe(`hand:${PLAYER_ONE}`);
    });
  });
});
