import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { st14PalaceAthene003 } from "./003-palace-athene.ts";

/** @behavioral-proof complete */
describe("Palace Athene (ST14-003)", () => {
  describePlayLimits(st14PalaceAthene003, 4, 3);
  describe("【Deploy】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.", () => {
    function trigger(count: number) {
      const game = GundamTestEngine.create(
        {
          hand: [st14PalaceAthene003],
          trash: [createMockUnit()],
          resourceArea: [...activeResources(3), ...restedResources(1)],
        },
        {
          trash: [
            ...Array.from({ length: count }, () => createMockUnit()),
            createMockPilot(),
            createMockBase(),
          ],
          shieldArea: [createMockUnit()],
          play: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const own = p.getCardsInZone("trash"),
        enemy = op.getCardsInZone("trash");
      expectSuccess(p.deployUnit(st14PalaceAthene003));
      return { p, op, own, enemy };
    }
    it.each([2, 3])(
      "the opponent chooses exactly two of their own Unit cards from %i available",
      (count) => {
        const { p, op, own, enemy } = trigger(count);
        const chosen = enemy.slice(count - 2, count);
        expect(op.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 2,
          maxTargets: 2,
          legalTargetIds: enemy.slice(0, count),
        });
        expectFailure(p.resolveEffect({ targets: chosen }));
        expectFailure(op.resolveEffect({ targets: [enemy[0]!] }), "WRONG_TARGET_COUNT");
        expectFailure(op.resolveEffect({ targets: [enemy[0]!, enemy[0]!] }), "DUPLICATE_TARGETS");
        for (const invalid of [
          own[0]!,
          ...enemy.slice(count),
          op.getCardsInZone("battleArea")[0]!,
        ]) {
          expectFailure(op.resolveEffect({ targets: [enemy[0]!, invalid] }), "ILLEGAL_TARGET");
        }
        expectSuccess(op.resolveEffect({ targets: chosen }));
        expect(op.getCardsInZone("trash")).toEqual(enemy.filter((id) => !chosen.includes(id)));
        expect(p.getCardsInZone("trash")).toEqual(own);
        expect(p.getCardsInZone("removalArea")).toEqual(chosen);
        expect(p.getCardZone(st14PalaceAthene003)).toBe(`battleArea:${PLAYER_ONE}`);
      },
    );
    it.each([0, 1])("Q557 forbids exiling a partial selection (%i Units)", (count) => {
      const { p, op, own, enemy } = trigger(count);
      expect(op.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(op.getCardsInZone("trash")).toEqual(enemy);
      expect(p.getCardsInZone("trash")).toEqual(own);
      expect(p.getCardsInZone("removalArea")).toEqual([]);
      expect(p.getCardZone(st14PalaceAthene003)).toBe(`battleArea:${PLAYER_ONE}`);
    });
  });
});
