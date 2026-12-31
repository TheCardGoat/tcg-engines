import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14BlazingMobileSuitRider014 } from "./014-blazing-mobile-suit-rider.ts";

/** @behavioral-proof complete */
describe("Blazing Mobile Suit Rider (ST14-014)", () => {
  describeCommandLimits(st14BlazingMobileSuitRider014, 5, 1, "both");
  describePilotCommand(st14BlazingMobileSuitRider014, "Garrod Ran & Tiffa Adill", 5, 1);
  describe("【Main】/【Action】Choose 1 enemy Unit that is Lv.5 or lower. It gets AP-3 during this turn. If there are 4 or more Command cards in your trash, choose 1 enemy Unit instead.", () => {
    it.each([
      [3, false],
      [3, true],
      [4, false],
      [4, true],
      [5, false],
    ] as const)(
      "counts exactly the %i Commands in trash, excluding the Command being played (Action %s)",
      (count, action) => {
        const game = GundamTestEngine.create(
          {
            hand: [st14BlazingMobileSuitRider014],
            play: [createMockUnit({ level: 1, ap: 4 })],
            resourceArea: activeResources(5),
            deck: 4,
            trash: [...Array.from({ length: count }, () => createMockCommand()), createMockUnit()],
          },
          {
            play: [5, 6, 9].map((level) => createMockUnit({ level, hp: 5, ap: 6 })),
            deck: 4,
            trash: [createMockCommand()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea"),
          own = p.getCardsInZone("battleArea")[0]!;
        if (action) {
          expectSuccess(p.passPhase());
          expectSuccess(op.passActionStep());
        }
        expectSuccess(p.playCommand(st14BlazingMobileSuitRider014));
        const legal = count >= 4 ? ids : ids.slice(0, 1);
        chooseSingleTarget(p, op, legal, legal.at(-1)!, [own, ...ids.slice(legal.length)]);
        const attack = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(attack()).toEqual(count >= 4 ? [6, 6, 3] : [3, 6, 6]);
        expect(p.getVisibleCard(own)?.effectiveAp).toBe(4);
        if (!action) {
          passTurnThroughPublicMoves(game, PLAYER_ONE);
          expect(attack()).toEqual([6, 6, 6]);
        }
      },
    );
  });
});
