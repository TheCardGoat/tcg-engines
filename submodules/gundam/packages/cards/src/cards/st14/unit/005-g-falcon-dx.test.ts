import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st14GFalconDx005 } from "./005-g-falcon-dx.ts";

/** @behavioral-proof complete */
describe("G-Falcon DX (ST14-005)", () => {
  describePlayLimits(st14GFalconDx005, 7, 6);
  describe("【Deploy】Choose 1 enemy Unit that is Lv.6 or lower. Rest it. Then, if there are 7 or more cards in your trash, it gets AP-2 during this turn.", () => {
    it.each([
      [6, false, false],
      [7, true, true],
      [8, true, false],
    ] as const)(
      "Q466 counts %i cards and modifies only the chosen enemy (penalty %s, rested %s)",
      (count, penalty, rested) => {
        const game = GundamTestEngine.create(
          {
            hand: [st14GFalconDx005],
            play: [createMockUnit({ level: 1 })],
            trash: Array.from({ length: count }, (_, i) =>
              i % 2 === 0 ? createMockPilot() : createMockUnit(),
            ),
            resourceArea: [...activeResources(6), ...restedResources(1)],
            deck: 5,
          },
          {
            play: [
              createMockUnit({ level: 1, ap: 6, traits: ["g team"] }),
              { card: createMockUnit({ level: 6, ap: 5 }), exhausted: rested },
              createMockUnit({ level: 7, ap: 6 }),
            ],
            deck: 6,
            trash: [createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea"),
          own = p.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.deployUnit(st14GFalconDx005));
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [ids[2]!, own]);
        const attack = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(attack()).toEqual([6, penalty ? 3 : 5, 6]);
        expect(ids.map((id) => op.isExhausted(id))).toEqual([false, true, false]);
        expect(p.getVisibleCard(p.getCardsInZone("battleArea")[1]!)?.effectiveAp).toBe(5);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(attack()).toEqual([6, 5, 6]);
      },
    );
  });
});
