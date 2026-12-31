import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st13OperationToInterceptSolomon015 } from "./015-operation-to-intercept-solomon.ts";

/** @behavioral-proof complete */
describe("Operation to Intercept Solomon (ST13-015)", () => {
  describeCommandLimits(st13OperationToInterceptSolomon015, 4, 2, "both");
  describe("【Burst】Add this card to your hand.", () => {
    it.each([true, false])("returns to hand only on accepting Burst (%s)", (accept) => {
      const game = GundamTestEngine.create(
        { play: [createMockUnit({ ap: 2 })] },
        { shieldArea: [st13OperationToInterceptSolomon015] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      restUnitsByAttackingDirectly(game, PLAYER_ONE, p.getCardsInZone("battleArea"));
      answerOptional(op, accept);
      expect(op.getCardZone(st13OperationToInterceptSolomon015)).toBe(
        accept ? `hand:${PLAYER_TWO}` : `trash:${PLAYER_TWO}`,
      );
      expect(op.getBoardView().pendingChoice).toBeUndefined();
    });
  });
  describe("【Main】/【Action】Choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit. Deal 3 damage to it.", () => {
    function setup(count = 4, enemy = true) {
      const game = GundamTestEngine.create(
        {
          hand: [st13OperationToInterceptSolomon015],
          play: [createMockUnit({ hp: 7 })],
          trash: [...Array.from({ length: count }, () => createMockUnit()), createMockPilot()],
          resourceArea: [...activeResources(2), ...restedResources(2)],
        },
        {
          play: enemy ? [createMockUnit({ hp: 6 }), createMockUnit({ hp: 6 })] : [],
          trash: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      return { p, op, trash: p.getCardsInZone("trash"), ids: op.getCardsInZone("battleArea") };
    }
    it.each([false, true])(
      "exiles the chosen three Unit cards before dealing 3 to one enemy (Action %s)",
      (action) => {
        const { p, op, trash, ids } = setup();
        if (action) {
          expectSuccess(p.passPhase());
          expectSuccess(op.passActionStep());
        }
        const command = p.getHand()[0]!;
        expectSuccess(p.playCommand(st13OperationToInterceptSolomon015));
        const selected = trash.slice(1, 4);
        expect(p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 3,
          maxTargets: 3,
          legalTargetIds: trash.slice(0, 4),
        });
        expectFailure(p.resolveEffect({ targets: trash.slice(0, 2) }), "WRONG_TARGET_COUNT");
        for (const invalid of [trash.at(-1)!, op.getCardsInZone("trash")[0]!]) {
          expectFailure(
            p.resolveEffect({ targets: [trash[0]!, trash[1]!, invalid] }),
            "ILLEGAL_TARGET",
          );
        }
        expectSuccess(p.resolveEffect({ targets: selected }));
        // CR 3-4-3: the Command remains in the same zone until resolution ends.
        expect(p.getCardsInZone("removalArea")).toEqual([command, ...selected]);
        expect(ids.map((id) => op.getDamage(id))).toEqual([0, 0]);
        chooseSingleTarget(p, op, ids, ids[action ? 1 : 0]!, [p.getCardsInZone("battleArea")[0]!]);
        expect(ids.map((id) => op.getDamage(id))).toEqual(action ? [0, 3] : [3, 0]);
        expect(p.getCardsInZone("removalArea")).toEqual(selected);
        expect(p.getCardZone(st13OperationToInterceptSolomon015)).toBe(`trash:${PLAYER_ONE}`);
      },
    );
    it("10-1-8-1-2 allows the first portion with no target for the follow-up", () => {
      const { p, trash } = setup(3, false);
      expectSuccess(p.playCommand(st13OperationToInterceptSolomon015));
      expectSuccess(p.resolveEffect({ targets: trash.slice(0, 3) }));
      expect(p.getCardsInZone("removalArea")).toEqual(trash.slice(0, 3));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getCardZone(st13OperationToInterceptSolomon015)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("does not play with only two Units in trash", () => {
      const { p, trash } = setup(2);
      expectFailure(p.playCommand(st13OperationToInterceptSolomon015), "NO_LEGAL_TARGETS");
      expect(p.getCardsInZone("trash")).toEqual(trash);
      expect(p.getCardZone(st13OperationToInterceptSolomon015)).toBe(`hand:${PLAYER_ONE}`);
    });
  });
});
