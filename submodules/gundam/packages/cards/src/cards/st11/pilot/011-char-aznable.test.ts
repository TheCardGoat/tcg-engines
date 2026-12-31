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
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st11CharAznable011 } from "./011-char-aznable.ts";

/** @behavioral-proof complete */
describe("Char Aznable (ST11-011)", () => {
  describePlayLimits(st11CharAznable011, 4, 1);
  describePilotBurst(st11CharAznable011);
  describe("【When Paired】All friendly (Marine) Units get AP+1 during this turn.", () => {
    it("includes the Marine host and every other friendly Marine until the turn ends", () => {
      const marine = () => createMockUnit({ ap: 2, traits: ["marine"] });
      const host = marine();
      const game = GundamTestEngine.create(
        {
          hand: [st11CharAznable011],
          play: [host, marine(), createMockUnit({ ap: 2, traits: ["zeon"] })],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: 5,
        },
        { play: [marine()], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = [...p.getCardsInZone("battleArea"), ...op.getCardsInZone("battleArea")];
      const stats = () => ids.map((id) => p.getVisibleCard(id)?.effectiveAp);
      expectSuccess(p.assignPilot(st11CharAznable011, host));
      expect(stats()).toEqual([5, 3, 2, 2]);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(stats()).toEqual([4, 2, 2, 2]);
    });
  });
});
