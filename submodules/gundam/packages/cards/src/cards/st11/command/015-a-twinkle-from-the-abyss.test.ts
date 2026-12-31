import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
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
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { st11ATwinkleFromTheAbyss015 } from "./015-a-twinkle-from-the-abyss.ts";

/** @behavioral-proof complete */
describe("A Twinkle from the Abyss (ST11-015)", () => {
  describeCommandLimits(st11ATwinkleFromTheAbyss015, 5, 2, "main");
  describe("【Main】Choose 1 (Marine) Unit card that is Lv.4 or lower from your trash. Deploy it rested.", () => {
    it("Q434–435 deploys a chosen Marine rested and resolves Deploy without paying again", () => {
      const { next, deck } = drawFixture();
      const game = GundamTestEngine.create(
        {
          hand: [st11ATwinkleFromTheAbyss015],
          resourceArea: [...activeResources(2), ...restedResources(3)],
          deck,
          trash: [
            createMockUnit({ traits: ["marine"], level: 1 }),
            createMockUnit({
              traits: ["marine"],
              level: 4,
              cost: 4,
              effects: [
                {
                  type: "triggered",
                  activation: { timing: ["deploy"] },
                  directives: [{ action: { action: "draw", count: 1 } }],
                  sourceText: "【Deploy】Draw 1.",
                },
              ],
            }),
            createMockUnit({ traits: ["marine"], level: 5 }),
            createMockUnit({ traits: ["zaft"], level: 4 }),
            createMockPilot({ traits: ["marine"], level: 2 }),
          ],
          play: [createMockUnit({ traits: ["marine"] })],
        },
        { trash: [createMockUnit({ traits: ["marine"] })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("trash"),
        original = p.getCardsInZone("battleArea")[0]!,
        chosen = ids[1]!;
      expectSuccess(p.playCommand(st11ATwinkleFromTheAbyss015));
      chooseSingleTarget(p, op, ids.slice(0, 2), chosen, [
        ...ids.slice(2),
        op.getCardsInZone("trash")[0]!,
        original,
      ]);
      expect(p.getCardsInZone("battleArea")).toEqual([original, chosen]);
      expect(p.isExhausted(chosen)).toBe(true);
      expect(p.isExhausted(original)).toBe(false);
      expect(visibleNumbers(p, "hand")).toEqual([next.cardNumber]);
      expect(p.deckCount()).toBe(4);
      expect(p.getCardsInZone("resourceArea").every((id) => p.isExhausted(id))).toBe(true);
      expect(p.getCardsInZone("trash")).not.toContain(chosen);
    });
    it("does not allow a play with only high-level or non-Marine Units in trash", () => {
      const p = GundamTestEngine.create({
        hand: [st11ATwinkleFromTheAbyss015],
        resourceArea: activeResources(5),
        trash: [createMockUnit({ traits: ["marine"], level: 5 }), createMockUnit()],
      }).asPlayer(PLAYER_ONE);
      expectFailure(p.playCommand(st11ATwinkleFromTheAbyss015));
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
