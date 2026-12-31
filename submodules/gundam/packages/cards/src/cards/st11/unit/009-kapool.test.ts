import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import { GundamTestEngine, PLAYER_ONE, PLAYER_TWO, createMockUnit } from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st11Kapool009 } from "./009-kapool.ts";

/** @behavioral-proof complete */
describe("Kapool (ST11-009)", () => {
  describePlayLimits(st11Kapool009, 1, 1);
  describe("【Destroyed】If it is your opponent's turn and a friendly (Marine) Unit is in play, draw 1.", () => {
    it.each([0, 1])("Q432 counts Kapool itself at destruction with %i other Marines", (count) => {
      const { next, deck } = drawFixture(6);
      const game = GundamTestEngine.create(
        { play: [createMockUnit({ ap: 2, hp: 3 })] },
        {
          play: [
            { card: st11Kapool009, exhausted: true },
            ...Array.from({ length: count }, () => createMockUnit({ traits: ["marine"] })),
          ],
          deck,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = op.getCardsInZone("battleArea")[0]!;
      resolveUnitBattle(game, PLAYER_ONE, p.getCardsInZone("battleArea")[0]!, id);
      expect(op.getCardsInZone("trash")).toContain(id);
      expect(visibleNumbers(op, "hand")).toEqual([next.cardNumber]);
      expect(op.deckCount()).toBe(5);
    });
    it("never draws on the controller's turn", () => {
      const game = GundamTestEngine.create(
        { play: [st11Kapool009, createMockUnit({ traits: ["marine"] })], deck: 6 },
        {
          play: [{ card: createMockUnit({ ap: 3, hp: 5 }), exhausted: true }],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!;
      resolveUnitBattle(game, PLAYER_ONE, id, op.getCardsInZone("battleArea")[0]!);
      expect(p.getCardsInZone("trash")).toContain(id);
      expect(p.getHand()).toEqual([]);
    });
  });
});
