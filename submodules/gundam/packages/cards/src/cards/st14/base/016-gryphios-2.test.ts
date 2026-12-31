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
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { st14Gryphios2016 } from "./016-gryphios-2.ts";

/** @behavioral-proof complete */
describe("Gryphios 2 (ST14-016)", () => {
  describePlayLimits(st14Gryphios2016, 3, 1);
  describeBaseShield(st14Gryphios2016);
  describe("【Once per Turn】During your turn, when a friendly Unit links, choose 1 enemy Unit that is Lv.5 or lower. It gets AP-1 during this turn.", () => {
    it("ignores an ordinary pair, triggers for the first Link and only once per turn", () => {
      const pilot = (name: string) => createMockPilot({ name, cost: 0, level: 1 });
      const hosts = () => createMockUnit({ linkCondition: "[Link]", level: 3 });
      const game = GundamTestEngine.create(
        {
          baseSection: [st14Gryphios2016],
          play: [hosts(), hosts(), hosts()],
          hand: [pilot("Other"), pilot("Link"), pilot("Link")],
          resourceArea: activeResources(3),
          deck: 4,
        },
        { play: [4, 5, 6].map((level) => createMockUnit({ level, ap: 2 })), deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        hand = p.getCardsInZone("hand"),
        targets = op.getCardsInZone("battleArea");
      const stats = () => targets.map((id) => op.getVisibleCard(id)?.effectiveAp);
      expectSuccess(p.assignPilot(hand[0]!, ids[0]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expectSuccess(p.assignPilot(hand[1]!, ids[1]!));
      chooseSingleTarget(p, op, targets.slice(0, 2), targets[1]!, [targets[2]!, ids[0]!]);
      expect(stats()).toEqual([2, 1, 2]);
      expectSuccess(p.assignPilot(hand[2]!, ids[2]!));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(stats()).toEqual([2, 1, 2]);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(stats()).toEqual([2, 2, 2]);
    });
  });
});
