import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06OnEdge108 } from "./108-on-edge.ts";

/** @behavioral-proof complete */
describe("On Edge (GD06-108)", () => {
  describeCommandLimits(gd06OnEdge108, 4, 1, "main");
  describePilotCommand(gd06OnEdge108, "Chara Soon", 4, 1);
  describe("【Main】All friendly (Neo Zeon) Units that are Lv.4 or lower get AP+2 during this turn.", () => {
    it("adds AP only to friendly Neo Zeon Units at level 4 or below", () => {
      const neo = (level: number) => createMockUnit({ level, ap: 3, traits: ["neo zeon"] });
      const game = GundamTestEngine.create(
        {
          hand: [gd06OnEdge108],
          play: [neo(1), neo(4), neo(5), createMockUnit({ level: 4, ap: 3, traits: ["zeon"] })],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: 5,
        },
        { play: [neo(2)], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = [...p.getCardsInZone("battleArea"), ...op.getCardsInZone("battleArea")];
      const stats = () => ids.map((id) => p.getVisibleCard(id)?.effectiveAp);
      expectSuccess(p.playCommand(gd06OnEdge108));
      expect(stats()).toEqual([5, 5, 3, 3, 3]);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(stats()).toEqual([3, 3, 3, 3, 3]);
    });
  });
});
