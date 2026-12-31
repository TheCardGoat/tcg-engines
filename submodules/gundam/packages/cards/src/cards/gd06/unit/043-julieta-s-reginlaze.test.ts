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
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06JulietaSReginlaze043 } from "./043-julieta-s-reginlaze.ts";

/** @behavioral-proof complete */
describe("Julieta's Reginlaze (GD06-043)", () => {
  describePlayLimits(gd06JulietaSReginlaze043, 4, 3);
  describe("【During Link】During your turn, all other (Gjallarhorn) Units get AP+1.", () => {
    it.each([true, false])(
      "increases every other Gjallarhorn Unit on both sides only during a friendly turn (Link %s)",
      (link) => {
        const pilot = createMockPilot({
          cost: 0,
          level: 0,
          traits: [link ? "gjallarhorn" : "zeon"],
          apBonus: 1,
        });
        const allies = () =>
          ["gjallarhorn", "zeon"].map((trait) => createMockUnit({ traits: [trait], ap: 2 }));
        const game = GundamTestEngine.create(
          {
            hand: [pilot],
            play: [gd06JulietaSReginlaze043, ...allies()],
            deck: 6,
            resourceArea: activeResources(1),
          },
          { play: allies(), deck: 6 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const stats = () =>
          [...p.getCardsInZone("battleArea").slice(1, 3), ...op.getCardsInZone("battleArea")].map(
            (id) => p.getVisibleCard(id)?.effectiveAp,
          );
        expect(stats()).toEqual([2, 2, 2, 2]);
        expectSuccess(p.assignPilot(pilot, gd06JulietaSReginlaze043));
        expect(p.getVisibleCard(gd06JulietaSReginlaze043)?.effectiveAp).toBe(5);
        expect(stats()).toEqual(link ? [3, 2, 3, 2] : [2, 2, 2, 2]);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(stats()).toEqual([2, 2, 2, 2]);
      },
    );
  });
});
