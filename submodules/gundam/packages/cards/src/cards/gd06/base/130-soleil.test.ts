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
import { gd06Soleil130 } from "./130-soleil.ts";

/** @behavioral-proof complete */
describe("Soleil (GD06-130)", () => {
  describePlayLimits(gd06Soleil130, 5, 1);
  describeBaseShield(gd06Soleil130, "enemyUnit");
  describe("【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.", () => {
    it.each([true, false])(
      "takes a Shield before choosing an unpaired enemy and counts each friendly Unit once (matching traits=%s)",
      (matching) => {
        const pilot = createMockPilot({ level: 1, cost: 0, apBonus: 0, hpBonus: 0 });
        const counter = "dianna counter",
          militia = "militia";
        const enemy = () => createMockUnit({ level: 4, ap: 5, traits: [counter] });
        const friend = (traits: string[]) =>
          createMockUnit({ ap: 5, traits: matching ? traits : ["zeon"] });
        const game = GundamTestEngine.create(
          {
            play: [enemy(), enemy(), enemy()],
            hand: [pilot],
            resourceArea: activeResources(1),
            deck: 4,
          },
          {
            hand: [gd06Soleil130],
            resourceArea: activeResources(5),
            shieldArea: [createMockUnit()],
            play: [friend([counter]), friend([militia]), friend([militia, counter]), friend([])],
            deck: 4,
          },
        );
        const p = game.asPlayer(PLAYER_TWO),
          op = game.asPlayer(PLAYER_ONE);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(op.assignPilot(pilot, ids[0]!));
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        const hand = p.getHand().length;
        expectSuccess(p.deployBase(gd06Soleil130));
        expect(p.getHand()).toHaveLength(hand);
        expect(p.shieldCount()).toBe(0);
        chooseSingleTarget(p, op, ids.slice(1), ids[1]!, [
          ids[0]!,
          p.getCardsInZone("battleArea")[0]!,
        ]);
        const stats = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
        expect(stats()).toEqual(matching ? [5, 2, 5] : [5, 5, 5]);
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        expect(stats()).toEqual([5, 5, 5]);
      },
    );
  });
});
