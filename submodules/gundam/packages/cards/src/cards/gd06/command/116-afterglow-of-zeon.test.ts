import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { describeCommandBurst } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06AfterglowOfZeon116 } from "./116-afterglow-of-zeon.ts";

/** @behavioral-proof complete */
describe("Afterglow of Zeon (GD06-116)", () => {
  describeCommandLimits(gd06AfterglowOfZeon116, 5, 5, "main");
  describeCommandBurst(gd06AfterglowOfZeon116);
  describe("【Main】Choose 1 purple (Zeon) Unit card that is Lv.5 or lower from your trash. Deploy it.", () => {
    function setup(legal = true) {
      const unit = (level: number) =>
        createMockUnit({
          level,
          cost: 5,
          color: "purple",
          traits: ["zeon"],
          effects: [
            {
              type: "triggered",
              activation: { timing: ["deploy"] },
              directives: [{ action: { action: "draw", count: 1 } }],
              sourceText: "【Deploy】Draw 1.",
            },
          ],
        });
      const game = GundamTestEngine.create(
        {
          hand: [gd06AfterglowOfZeon116],
          resourceArea: activeResources(5),
          deck: 4,
          trash: [
            unit(6),
            createMockUnit({ level: 5, color: "red", traits: ["zeon"] }),
            createMockUnit({ level: 5, color: "purple", traits: ["neo zeon"] }),
            createMockPilot({ level: 5, color: "purple", traits: ["zeon"] }),
            ...(legal ? [unit(4), unit(5)] : []),
          ],
        },
        { trash: [unit(5)] },
      );
      return { p: game.asPlayer(PLAYER_ONE), op: game.asPlayer(PLAYER_TWO) };
    }
    it("Q543–544 deploys one purple Zeon Unit for free, then resolves its Deploy draw", () => {
      const { p, op } = setup();
      const ids = p.getCardsInZone("trash");
      expectSuccess(p.playCommand(gd06AfterglowOfZeon116));
      chooseSingleTarget(p, op, ids.slice(4), ids[5]!, [
        ...ids.slice(0, 4),
        op.getCardsInZone("trash")[0]!,
      ]);
      expect(p.getCardsInZone("battleArea")).toEqual([ids[5]]);
      expect(p.getHand()).toHaveLength(1);
      expect(p.getCardsInZone("resourceArea").every((id) => p.isExhausted(id))).toBe(true);
      expect(p.isExhausted(ids[5]!)).toBe(false);
      expectFailure(p.enterBattle(ids[5]!, "direct"), "CANNOT_ATTACK");
    });
    it("rejects play with no matching card in your trash", () => {
      const { p } = setup(false);
      expectFailure(p.playCommand(gd06AfterglowOfZeon116), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
