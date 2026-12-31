import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectPrivateLook, inspectionBase } from "../../../test-helpers/deck-look-test-helpers.ts";
import { gd06Bellona032 } from "./032-bellona.ts";

/** @behavioral-proof complete */
describe("Bellona (GD06-032)", () => {
  describePlayLimits(gd06Bellona032, 1, 1);
  describe("【Destroyed】Look at the top 2 cards of your deck. You may reveal 1 (Ghingnham Fleet)/(Dianna Counter) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.", () => {
    function destroyed(wrong = false) {
      const enemy = createMockUnit({ ap: 1, hp: 3 });
      const game = GundamTestEngine.create(
        { play: [enemy], deck: 4 },
        {
          play: [{ card: gd06Bellona032, exhausted: true }],
          baseSection: [inspectionBase()],
          deck: [
            createMockUnit({ traits: ["ghingnham fleet"] }),
            wrong
              ? createMockPilot({ traits: ["ghingnham fleet"] })
              : createMockUnit({ traits: ["dianna counter"] }),
            createMockUnit({ traits: [wrong ? "other" : "ghingnham fleet"] }),
          ],
        },
      );
      const p = game.asPlayer(PLAYER_TWO),
        op = game.asPlayer(PLAYER_ONE);
      expectSuccess(op.enterBattle(enemy, p.getCardsInZone("battleArea")[0]!));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getCardZone(gd06Bellona032)).toBe(`trash:${PLAYER_TWO}`);
      return { p, ...expectPrivateLook(p, op, 2, "enemyTurn") };
    }
    it.each([0, 1])("offers a Unit of either trait (choice %i)", (index) => {
      const check = destroyed();
      expect(check.prompt.legalTutorCardIds).toEqual(check.prompt.revealedCardIds);
      const id = check.prompt.legalTutorCardIds[index]!;
      check.randomBottom(id);
      expect(check.p.getHand()).toEqual([id]);
    });
    it("declines the optional reveal when both are eligible", () => {
      const check = destroyed();
      check.randomBottom();
      expect(check.p.getHand()).toEqual([]);
    });
    it("Q502 requires a look but excludes even a matching Pilot or a matching third card", () => {
      const check = destroyed(true);
      check.rejectInvalid();
      expect(check.prompt.legalTutorCardIds).toEqual([]);
      for (const id of [...check.prompt.revealedCardIds, "outside-look"])
        expectFailure(check.select(id), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
    });
  });
});
