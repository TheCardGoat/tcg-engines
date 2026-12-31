import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { gd06YomagnTho127 } from "./127-yomagn-tho.ts";

/** @behavioral-proof complete */
describe("Yomagn'tho (GD06-127)", () => {
  describePlayLimits(gd06YomagnTho127, 4, 2);
  describeBaseShield(gd06YomagnTho127);
  describe("【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn, place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.", () => {
    it.each(["first", "second", "old"] as const)(
      "takes a Shield and checks the top two cards only (Alphacide in %s)",
      (where) => {
        const card = (match = false) =>
          createMockUnit({ traits: match ? ["alphacide"] : ["academy"], ap: 1 });
        const first = card(where === "first"),
          second = card(where === "second");
        const game = GundamTestEngine.create(
          {
            hand: [gd06YomagnTho127],
            resourceArea: activeResources(4),
            play: [card()],
            shieldArea: [card(true)],
            trash: [card(true)],
            deck: [card(true), second, first],
          },
          { play: [1, 2, 3].map((ap) => createMockUnit({ ap })) },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(p.deployBase(gd06YomagnTho127));
        expect(p.getHand()).toHaveLength(1);
        expect(p.deckCount()).toBe(1);
        expect(p.getCardsInZone("trash")).toHaveLength(3);
        expect(visibleNumbers(p, "trash")).toEqual(
          expect.arrayContaining([first.cardNumber, second.cardNumber]),
        );
        if (where === "old") {
          expect(p.getBoardView().pendingChoice).toBeFalsy();
          expect(op.getCardsInZone("battleArea")).toEqual(ids);
        } else {
          chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
            ids[2]!,
            p.getCardsInZone("battleArea")[0]!,
          ]);
          expect(op.getCardsInZone("battleArea")).toEqual([ids[0], ids[2]]);
          expect(op.getCardZone(ids[1]!)).toBe(`trash:${PLAYER_TWO}`);
        }
      },
    );
    it("a Burst on the enemy turn adds a Shield without milling", () => {
      const game = GundamTestEngine.create(
        { play: [createMockUnit({ ap: 1 })] },
        { shieldArea: [gd06YomagnTho127, createMockUnit()], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      restUnitsByAttackingDirectly(game, PLAYER_ONE, p.getCardsInZone("battleArea"));
      answerOptional(op, true);
      expect(op.getCardsInZone("baseSection")).toHaveLength(1);
      expect(op.getHand()).toHaveLength(1);
      expect(op.getCardsInZone("deck")).toHaveLength(4);
      expect(op.getBoardView().pendingChoice).toBeFalsy();
    });
  });
});
