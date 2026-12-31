import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06SteelyLoyalty111 } from "./111-steely-loyalty.ts";

/** @behavioral-proof complete */
describe("Steely Loyalty (GD06-111)", () => {
  describeCommandLimits(gd06SteelyLoyalty111, 5, 1, "action");
  describePilotCommand(gd06SteelyLoyalty111, "Julieta Juris", 5, 1);
  describe("【Action】If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit. Deal 2 damage to it.", () => {
    function setup(fourth = true) {
      const traits = ["gjallarhorn"];
      const game = GundamTestEngine.create(
        {
          hand: [gd06SteelyLoyalty111],
          resourceArea: activeResources(5),
          play: [createMockUnit({ traits })],
          trash: [
            createMockPilot({ traits }),
            createMockBase({ traits }),
            createMockUnit({ traits }),
            createMockUnit({ traits: fourth ? traits : ["tekkadan"] }),
          ],
        },
        {
          play: [createMockUnit({ hp: 4 }), createMockUnit({ hp: 4 })],
          trash: [createMockUnit({ traits })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      return { p, op };
    }
    it("counts cards across types and damages only one enemy for 2 at exactly four", () => {
      const { p, op } = setup();
      const targets = op.getCardsInZone("battleArea");
      expectSuccess(p.playCommand(gd06SteelyLoyalty111));
      chooseSingleTarget(p, op, targets, targets[1]!, [p.getCardsInZone("battleArea")[0]!]);
      expect(targets.map((id) => op.getDamage(id))).toEqual([0, 2]);
    });
    it("does not count the opponent's trash or a Unit in play", () => {
      const { p } = setup(false);
      expectFailure(p.playCommand(gd06SteelyLoyalty111), "PRECONDITION_FAILED");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
