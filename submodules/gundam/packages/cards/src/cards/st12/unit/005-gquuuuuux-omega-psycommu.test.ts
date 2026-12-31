import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockBase,
  createMockCommand,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { st12GquuuuuuxOmegaPsycommu005 } from "./005-gquuuuuux-omega-psycommu.ts";

/** @behavioral-proof complete */
describe("GQuuuuuuX (Omega Psycommu) (ST12-005)", () => {
  describePlayLimits(st12GquuuuuuxOmegaPsycommu005, 3, 2);
  describe("【Attack】You may discard 1. If you do, draw 1.", () => {
    it.each([true, false])("only draws after discarding a chosen card (accept %s)", (accept) => {
      const { next, deck } = drawFixture();
      const game = GundamTestEngine.create(
        {
          play: [st12GquuuuuuxOmegaPsycommu005],
          hand: [createMockPilot(), createMockCommand()],
          deck,
        },
        { baseSection: [createMockBase()], hand: [createMockCommand()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const hand = p.getHand();
      expectSuccess(p.enterBattle(st12GquuuuuuxOmegaPsycommu005, "direct"));
      expect(p.getHand()).toEqual(hand);
      expect(JSON.stringify(op.getBoardView())).not.toContain(hand[1]!);
      answerOptional(p, accept);
      if (accept)
        chooseSingleTarget(p, op, hand, hand[1]!, [
          op.getHand()[0]!,
          p.getCardsInZone("battleArea")[0]!,
        ]);
      expect(p.getHand()[0]).toBe(hand[0]);
      expect(p.handCount()).toBe(2);
      expect(p.deckCount()).toBe(accept ? 4 : 5);
      if (accept) expect(visibleNumbers(p, "hand")[1]).toBe(next.cardNumber);
      else expect(p.getHand()).toEqual(hand);
      expect(p.getCardsInZone("trash")).toEqual(accept ? [hand[1]] : []);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
    });
    it("never draws or prompts with an empty hand", () => {
      const p = GundamTestEngine.create(
        { play: [st12GquuuuuuxOmegaPsycommu005], deck: 5 },
        { baseSection: [createMockBase()] },
      ).asPlayer(PLAYER_ONE);
      expectSuccess(p.enterBattle(st12GquuuuuuxOmegaPsycommu005, "direct"));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(p.getHand()).toEqual([]);
    });
  });
});
