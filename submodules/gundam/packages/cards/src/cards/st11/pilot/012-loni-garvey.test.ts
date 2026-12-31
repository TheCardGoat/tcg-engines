import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import {
  createRepeatAttacker,
  resolveUnitBattle,
} from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st11LoniGarvey012 } from "./012-loni-garvey.ts";

/** @behavioral-proof complete */
describe("Loni Garvey (ST11-012)", () => {
  describePlayLimits(st11LoniGarvey012, 4, 1);
  describePilotBurst(st11LoniGarvey012);
  describe("【When Paired】Choose 1 friendly (Marine) Unit. During this turn, when it receives battle damage from an enemy Unit, reduce it by 2.", () => {
    it("reduces each enemy battle hit by 2 only on the chosen Marine and only this turn", () => {
      const host = createMockUnit({ traits: ["marine"], level: 5, ap: 1 });
      const game = GundamTestEngine.create(
        {
          play: [host, createRepeatAttacker("marine"), createMockUnit({ traits: ["neo zeon"] })],
          hand: [st11LoniGarvey012],
          resourceArea: activeResources(4),
          deck: 4,
        },
        {
          play: [{ card: createMockUnit({ traits: ["marine"], ap: 3, hp: 8 }), exhausted: true }],
          deck: 4,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [first, second, other] = p.getCardsInZone("battleArea");
      const foe = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.assignPilot(st11LoniGarvey012, host));
      chooseSingleTarget(p, op, [first!, second!], second!, [other!, foe]);
      resolveUnitBattle(game, PLAYER_ONE, second!, foe);
      expect(p.getDamage(second!)).toBe(1);
      expectSuccess(p.activateAbility(second!, 0));
      resolveUnitBattle(game, PLAYER_ONE, second!, foe);
      expect(p.getDamage(second!)).toBe(2);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      resolveUnitBattle(game, PLAYER_TWO, foe, second!);
      expect(p.getDamage(second!)).toBe(5);
    });
    it("needs no target when the only Marine unit is an enemy", () => {
      const host = createMockUnit({ traits: ["zeon"], level: 4 });
      const p = GundamTestEngine.create(
        { play: [host], hand: [st11LoniGarvey012], resourceArea: activeResources(4) },
        { play: [createMockUnit({ traits: ["marine"] })] },
      ).asPlayer(PLAYER_ONE);
      expectSuccess(p.assignPilot(st11LoniGarvey012, host));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
    });
  });
});
