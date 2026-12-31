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
import { gd06GymGhingnham085 } from "./085-gym-ghingnham.ts";

/** @behavioral-proof complete */
describe("Gym Ghingnham (GD06-085)", () => {
  describePlayLimits(gd06GymGhingnham085, 5, 1);
  describePilotBurst(gd06GymGhingnham085);
  describe("【During Link】All your (Ghingnham Fleet) Units get AP+1 during your opponent's turn.", () => {
    it.each([true, false])(
      "grants AP to the controller's fleet during the other turn (Link %s)",
      (link) => {
        const fleet = () => createMockUnit({ traits: ["ghingnham fleet"], ap: 3 });
        const host = createMockUnit({
          traits: ["ghingnham fleet"],
          linkCondition: link ? "[Gym Ghingnham]" : "[Someone Else]",
          ap: 2,
        });
        const game = GundamTestEngine.create(
          {
            play: [host, fleet(), createMockUnit({ ap: 3 })],
            hand: [gd06GymGhingnham085],
            resourceArea: [...activeResources(1), ...restedResources(4)],
            deck: 6,
          },
          { play: [fleet()], deck: 6 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const cards = [...p.getCardsInZone("battleArea"), ...op.getCardsInZone("battleArea")];
        const stats = () => cards.map((id) => p.getVisibleCard(id)?.effectiveAp);
        expectSuccess(p.assignPilot(gd06GymGhingnham085, host));
        expect(stats()).toEqual([4, 3, 3, 3]);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(stats()).toEqual(link ? [5, 4, 3, 3] : [4, 3, 3, 3]);
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        expect(stats()).toEqual([4, 3, 3, 3]);
      },
    );
  });
});
