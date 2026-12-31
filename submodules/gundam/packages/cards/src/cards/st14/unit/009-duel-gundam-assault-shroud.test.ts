import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  restedResources,
  createMockUnit,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st14DuelGundamAssaultShroud009 } from "./009-duel-gundam-assault-shroud.ts";

/** @behavioral-proof complete */
describe("Duel Gundam (Assault Shroud) (ST14-009)", () => {
  describePlayLimits(st14DuelGundamAssaultShroud009, 3, 3);
  describe("【Destroyed】Place 1 EX Resource.", () => {
    it.each([1, 2, 3])(
      "only lethal damage (%i) gives its owner an active EX Resource",
      (damage) => {
        const game = GundamTestEngine.create(
          { play: [createMockUnit({ ap: damage, hp: 6 })] },
          {
            play: [{ card: st14DuelGundamAssaultShroud009, exhausted: true }],
            resourceArea: restedResources(1),
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const original = op.getCardsInZone("resourceArea")[0]!;
        resolveUnitBattle(
          game,
          PLAYER_ONE,
          p.getCardsInZone("battleArea")[0]!,
          op.getCardsInZone("battleArea")[0]!,
        );
        const resources = op.getCardsInZone("resourceArea");
        expect(op.isExhausted(original)).toBe(true);
        expect(p.getCardsInZone("resourceArea")).toHaveLength(0);
        if (damage < 2) {
          expect(resources).toEqual([original]);
          return;
        }
        expect(resources).toHaveLength(2);
        expect(op.getVisibleDefinition(resources[1]!)?.name).toBe("EX Resource");
        expect(op.isExhausted(resources[1]!)).toBe(false);
      },
    );
  });
});
