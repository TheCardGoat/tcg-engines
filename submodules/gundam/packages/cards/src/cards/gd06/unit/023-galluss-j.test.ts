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
import { gd06GallussJ023 } from "./023-galluss-j.ts";

/** @behavioral-proof complete */
describe("Galluss J (GD06-023)", () => {
  describePlayLimits(gd06GallussJ023, 1, 1);
  describe("【Deploy】Rest this Unit. Then, choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.", () => {
    it.each(["link", "nonlink", "unpaired"] as const)(
      "rests first and readies only for a Link Unit (%s)",
      (pair) => {
        const pilot = createMockPilot({
          name: "Linked Pilot",
          apBonus: 0,
          hpBonus: 0,
          cost: 0,
          level: 0,
        });
        const neo = (level: number) =>
          createMockUnit({ traits: ["neo zeon"], level, ap: 2, linkCondition: "[Linked Pilot]" });
        const game = GundamTestEngine.create(
          {
            hand: [gd06GallussJ023, pilot],
            resourceArea: activeResources(1),
            deck: 5,
            play: [
              neo(2),
              neo(3),
              createMockUnit({ level: 6, traits: ["neo zeon"], ap: 3 }),
              createMockUnit({ level: 4, traits: ["zeon"] }),
            ],
          },
          { play: [neo(5)], deck: 5 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          target = pair === "nonlink" ? ids[2]! : ids[1]!;
        if (pair !== "unpaired") expectSuccess(p.assignPilot(pilot, target));
        expectSuccess(p.deployUnit(gd06GallussJ023));
        expect(p.isExhausted(gd06GallussJ023)).toBe(true);
        chooseSingleTarget(p, op, ids.slice(1, 3), target, [
          ids[0]!,
          ids[3]!,
          op.getCardsInZone("battleArea")[0]!,
        ]);
        expect(p.isExhausted(gd06GallussJ023)).toBe(pair !== "link");
        const ap = () => ids.slice(1, 3).map((id) => p.getVisibleCard(id)?.effectiveAp);
        expect(ap()).toEqual(pair === "nonlink" ? [2, 4] : [3, 3]);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(ap()).toEqual([2, 3]);
      },
    );
    it("rests even if the second part has no legal choice", () => {
      const p = GundamTestEngine.create({
        hand: [gd06GallussJ023],
        resourceArea: activeResources(1),
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06GallussJ023));
      expect(p.isExhausted(gd06GallussJ023)).toBe(true);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
    });
  });
});
