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
import {
  describeCommandLimits,
  describePilotCommand,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06WheelSpokeFormation107 } from "./107-wheel-spoke-formation.ts";

/** @behavioral-proof complete */
describe("Wheel Spoke Formation (GD06-107)", () => {
  describeCommandLimits(gd06WheelSpokeFormation107, 3, 1, "main");
  describePilotCommand(gd06WheelSpokeFormation107, "Sweatson Stero", 3, 1);
  describe("【Main】If you have a (Ghingnham Fleet) Unit in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.", () => {
    function setup(condition = true, legal = true) {
      const blocker = (ap: number, traits: string[] = []) =>
        createMockUnit({ ap, traits, keywordEffects: [{ keyword: "Blocker" }] });
      const host = blocker(1, condition ? ["ghingnham fleet"] : []);
      const engine = GundamTestEngine.create(
        {
          hand: [gd06WheelSpokeFormation107],
          play: [host],
          resourceArea: [...activeResources(1), ...restedResources(2)],
        },
        {
          play: [
            blocker(4),
            createMockUnit({ ap: 3 }),
            ...(legal ? [blocker(3, ["ghingnham fleet"])] : []),
          ],
        },
      );
      const p = engine.asPlayer(PLAYER_ONE),
        op = engine.asPlayer(PLAYER_TWO);
      const [high, plain, target] = op.getCardsInZone("battleArea");
      return {
        p,
        op,
        high: high!,
        plain: plain!,
        target: target!,
        friend: p.getCardsInZone("battleArea")[0]!,
      };
    }
    it("destroys the chosen eligible Blocker and moves the Command to trash", () => {
      const { p, op, target, plain } = setup();
      expectSuccess(p.playCommand(gd06WheelSpokeFormation107));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [target],
      });
      expectSuccess(p.resolveEffect({ targets: [target] }));
      expect(op.getCardZone(target)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getCardZone(plain)).toBe(`battleArea:${PLAYER_TWO}`);
      expect(p.getCardZone(gd06WheelSpokeFormation107)).toBe(`trash:${PLAYER_ONE}`);
    });
    it.each(["high", "plain", "friend"] as const)("rejects the %s Unit", (invalid) => {
      const x = setup();
      expectSuccess(x.p.playCommand(gd06WheelSpokeFormation107));
      expectFailure(x.p.resolveEffect({ targets: [x[invalid]] }), "ILLEGAL_TARGET");
      expectSuccess(x.p.resolveEffect({ targets: [x.target] }));
    });
    it("does not rely on an enemy Ghingnham Fleet Unit for its condition", () => {
      const { p } = setup(false);
      expectFailure(p.playCommand(gd06WheelSpokeFormation107), "PRECONDITION_FAILED");
      expect(p.getHand()).toHaveLength(1);
    });
    it("cannot play without an enemy target", () => {
      const { p } = setup(true, false);
      expectFailure(p.playCommand(gd06WheelSpokeFormation107), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
