import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd01MidairModifications121 } from "../../gd01/command/121-midair-modifications.ts";
import { gd06GundamSandrockCustomEw067 } from "./067-gundam-sandrock-custom-ew.ts";

/** @behavioral-proof complete */
describe("Gundam Sandrock Custom (EW) (GD06-067)", () => {
  describePlayLimits(gd06GundamSandrockCustomEw067, 5, 4);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("intercepts an attack with Blocker", () =>
      expectBlockerAbility(gd06GundamSandrockCustomEw067));
  });
  describe("【When Paired･Lv.4 or Higher Pilot】Choose 1 rested enemy Unit with 3 or less HP. It won't be set as active during the start phase of your opponent's next turn.", () => {
    function pair(level: number) {
      const pilot = createMockPilot({ level, cost: 0 });
      const game = GundamTestEngine.create(
        {
          play: [gd06GundamSandrockCustomEw067, createMockUnit({ ap: 1 })],
          hand: [pilot],
          resourceArea: activeResources(6),
          deck: 6,
        },
        {
          play: [
            { card: createMockUnit({ hp: 2 }), exhausted: true },
            {
              card: createMockUnit({ hp: 5, keywordEffects: [{ keyword: "Blocker" }] }),
              damage: 2,
              exhausted: true,
            },
            { card: createMockUnit({ hp: 4 }), exhausted: true },
            createMockUnit({ hp: 3 }),
          ],
          deck: 6,
          shieldArea: [gd01MidairModifications121],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO),
        ids = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(pilot, gd06GundamSandrockCustomEw067));
      if (level >= 4)
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
          ...ids.slice(2),
          p.getCardsInZone("battleArea")[0]!,
        ]);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      return { game, p, op, ids };
    }
    it.each([3, 4, 5])(
      "prevents just the next start-phase ready after pairing a level %i Pilot",
      (level) => {
        const { game, op, ids } = pair(level);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(ids.map((id) => op.isExhausted(id))).toEqual([false, level >= 4, false, false]);
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(op.isExhausted(ids[1]!)).toBe(false);
      },
    );
    it("Q528 allows an intervening Burst to ready the chosen Blocker", () => {
      const { p, op, ids } = pair(4);
      expectSuccess(p.enterBattle(p.getCardsInZone("battleArea")[1]!, "direct"));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      answerOptional(op, true);
      chooseSingleTarget(op, p, [ids[1]!], ids[1]!);
      expect(op.isExhausted(ids[1]!)).toBe(false);
    });
  });
});
