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
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06GundamHeavyarmsCustomEw068 } from "./068-gundam-heavyarms-custom-ew.ts";

/** @behavioral-proof complete */
describe("Gundam Heavyarms Custom (EW) (GD06-068)", () => {
  describePlayLimits(gd06GundamHeavyarmsCustomEw068, 4, 3);
  describe("【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Rest it. If you have another (G Team)/(Preventer) Unit in play, that enemy Unit gets AP-2 during this turn.", () => {
    it.each([
      ["g team", true, true],
      ["preventer", true, false],
      ["aeug", false, false],
    ] as const)(
      "Q529 checks the other Unit (%s) and modifies only the chosen enemy (penalty %s, rested %s)",
      (trait, penalty, rested) => {
        const game = GundamTestEngine.create(
          {
            hand: [gd06GundamHeavyarmsCustomEw068],
            play: [createMockUnit({ level: 1, traits: [trait] })],
            resourceArea: [...activeResources(3), ...restedResources(1)],
            deck: 5,
          },
          {
            play: [
              createMockUnit({ level: 1, ap: 6, traits: ["g team"] }),
              { card: createMockUnit({ level: 3, ap: 5 }), exhausted: rested },
              createMockUnit({ level: 4, ap: 6 }),
            ],
            deck: 6,
            trash: [createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea"),
          own = p.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.deployUnit(gd06GundamHeavyarmsCustomEw068));
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [ids[2]!, own]);
        const attack = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(attack()).toEqual([6, penalty ? 3 : 5, 6]);
        expect(ids.map((id) => op.isExhausted(id))).toEqual([false, true, false]);
        expect(p.getVisibleCard(p.getCardsInZone("battleArea")[1]!)?.effectiveAp).toBe(4);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(attack()).toEqual([6, 5, 6]);
      },
    );
  });
});
