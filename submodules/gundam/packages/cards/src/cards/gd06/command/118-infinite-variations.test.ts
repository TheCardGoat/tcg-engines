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
import { gd06InfiniteVariations118 } from "./118-infinite-variations.ts";

/** @behavioral-proof complete */
describe("Infinite Variations (GD06-118)", () => {
  describeCommandLimits(gd06InfiniteVariations118, 5, 2, "both");
  describe("【Main】/【Action】Choose a number of enemy Units up to the number of white Units with<Blocker> you have in play. They get AP-2 during this turn.", () => {
    function setup(count = 2, enemies = 3, action = false) {
      const white = () =>
        createMockUnit({ ap: 5, color: "white", keywordEffects: [{ keyword: "Blocker" }] });
      const play = [
        ...Array.from({ length: count }, white),
        createMockUnit({ ap: 5, color: "white" }),
        createMockUnit({ ap: 5, color: "blue", keywordEffects: [{ keyword: "Blocker" }] }),
      ];
      const game = GundamTestEngine.create(
        {
          play,
          hand: [gd06InfiniteVariations118],
          resourceArea: [...activeResources(2), ...restedResources(3)],
          deck: 5,
        },
        { play: Array.from({ length: enemies }, white), deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      if (action) {
        expectSuccess(p.passPhase());
        expectSuccess(op.passActionStep());
      }
      return {
        p,
        op,
        targets: op.getCardsInZone("battleArea"),
        friend: p.getCardsInZone("battleArea")[0]!,
      };
    }
    it("offers one to two, excluding other colors, non-Blockers and enemy Blockers from the count", () => {
      const { p, op, targets, friend } = setup();
      expectSuccess(p.playCommand(gd06InfiniteVariations118));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 1,
        maxTargets: 2,
        legalTargetIds: targets,
      });
      expectSuccess(p.resolveEffect({ targets: [targets[0]!, targets[2]!] }));
      expect(targets.map((id) => op.getVisibleCard(id)?.effectiveAp)).toEqual([3, 5, 3]);
      expect(p.getVisibleCard(friend)?.effectiveAp).toBe(5);
      expect(p.getCardZone(gd06InfiniteVariations118)).toBe(`trash:${PLAYER_ONE}`);
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      expectSuccess(p.passActionStep());
      expect(targets.map((id) => op.getVisibleCard(id)?.effectiveAp)).toEqual([5, 5, 5]);
    });
    it("allows choosing only one enemy during the Action Step", () => {
      const { p, op, targets } = setup(2, 3, true);
      expectSuccess(p.playCommand(gd06InfiniteVariations118));
      expectSuccess(p.resolveEffect({ targets: [targets[1]!] }));
      expect(targets.map((id) => op.getVisibleCard(id)?.effectiveAp)).toEqual([5, 3, 5]);
    });
    it("caps the prompt at the available enemy Units", () => {
      const { p, targets } = setup(3, 1);
      expectSuccess(p.playCommand(gd06InfiniteVariations118));
      expect(p.getBoardView().pendingChoice).toMatchObject({ minTargets: 1, maxTargets: 1 });
      expectSuccess(p.resolveEffect({ targets }));
    });
    it("rejects a third target without applying the first two modifiers", () => {
      const { p, op, targets } = setup();
      expectSuccess(p.playCommand(gd06InfiniteVariations118));
      expectFailure(p.resolveEffect({ targets }), "WRONG_TARGET_COUNT");
      expect(targets.map((id) => op.getVisibleCard(id)?.effectiveAp)).toEqual([5, 5, 5]);
      expectSuccess(p.resolveEffect({ targets: targets.slice(0, 2) }));
    });
    it("rejects a friendly target", () => {
      const { p, targets, friend } = setup();
      expectSuccess(p.playCommand(gd06InfiniteVariations118));
      expectFailure(p.resolveEffect({ targets: [friend] }), "ILLEGAL_TARGET");
      expectSuccess(p.resolveEffect({ targets: targets.slice(0, 1) }));
    });
    it("cannot be played without an enemy Unit", () => {
      const { p } = setup(2, 0);
      expectFailure(p.playCommand(gd06InfiniteVariations118), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
    it("cannot choose a positive number with no qualifying white Blocker (1-3-5)", () => {
      const { p } = setup(0);
      expectFailure(p.playCommand(gd06InfiniteVariations118), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
