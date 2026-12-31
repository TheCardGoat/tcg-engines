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
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { describePilotAlias } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12MilliardoPeacecraft011 } from "./011-milliardo-peacecraft.ts";

/** @behavioral-proof complete */
describe("Milliardo Peacecraft (ST12-011)", () => {
  describePlayLimits(st12MilliardoPeacecraft011, 5, 1);
  describePilotBurst(st12MilliardoPeacecraft011);
  describePilotAlias(st12MilliardoPeacecraft011, "Zechs Merquise");
  describe("【Activate･Action】【Once per Turn】Choose 1 damaged enemy Unit battling this Unit. Deal 2 damage to it.", () => {
    function setup(damage = 1) {
      const host = createMockUnit({ ap: 1, hp: 8 }),
        friend = createMockUnit({ ap: 2, hp: 8 });
      const defender = createMockUnit({ ap: 1, hp: 9 }),
        other = createMockUnit({ ap: 2, hp: 9 });
      const game = GundamTestEngine.create(
        {
          play: [host, friend],
          hand: [st12MilliardoPeacecraft011],
          resourceArea: [...activeResources(1), ...restedResources(4)],
        },
        {
          play: [
            { card: defender, exhausted: true, damage },
            { card: other, exhausted: true, damage: 2 },
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const pilot = p.getHand()[0]!,
        [target, wrong] = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(st12MilliardoPeacecraft011, host));
      function start(useFriend = false) {
        expectSuccess(p.enterBattle(useFriend ? friend : host, target!));
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
      }
      return { p, op, pilot, target: target!, wrong: wrong!, start };
    }
    it("damages the opponent in this battle exactly once", () => {
      const { p, op, pilot, target, wrong, start } = setup();
      expectFailure(p.activateAbility(pilot, 0), "WRONG_PHASE");
      start();
      expectSuccess(p.activateAbility(pilot, 0));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [target],
      });
      expectFailure(p.resolveEffect({ targets: [wrong] }), "ILLEGAL_TARGET");
      expectSuccess(p.resolveEffect({ targets: [target] }));
      expect(op.getDamage(target)).toBe(3);
      expect(op.getDamage(wrong)).toBe(2);
      expectSuccess(op.passBattleAction());
      expectFailure(p.activateAbility(pilot, 0), "ABILITY_LIMIT_REACHED");
    });
    it.each([
      [0, false],
      [1, true],
    ] as const)(
      "requires damage (%i) to a Unit battling the host rather than another Unit (%s)",
      (damage, friend) => {
        const { p, op, pilot, target, wrong, start } = setup(damage);
        start(friend);
        expectFailure(p.activateAbility(pilot, 0), "NO_LEGAL_TARGETS");
        expect(op.getDamage(target)).toBe(damage);
        expect(op.getDamage(wrong)).toBe(2);
      },
    );
  });
});
