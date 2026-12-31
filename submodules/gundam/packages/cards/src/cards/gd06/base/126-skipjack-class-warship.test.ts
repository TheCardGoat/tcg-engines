import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { gd06SkipjackClassWarship126 } from "./126-skipjack-class-warship.ts";

/** @behavioral-proof complete */
describe("Skipjack-class Warship (GD06-126)", () => {
  describePlayLimits(gd06SkipjackClassWarship126, 3, 1);
  describeBaseShield(gd06SkipjackClassWarship126);
  describe("【Deploy】Add 1 of your Shields to your hand. Then, if a friendly (Gjallarhorn) Unit is in play, choose 1 damaged enemy Unit. Deal 1 damage to it.", () => {
    it.each([
      [true, 3],
      [true, 1],
      [false, 3],
    ] as const)(
      "takes a Shield before choosing only a damaged enemy with a friendly Gjallarhorn (Shield=%s, damage=%i)",
      (shield, damage) => {
        const unit = () => createMockUnit({ hp: 4, traits: ["gjallarhorn"] });
        const game = GundamTestEngine.create(
          {
            hand: [gd06SkipjackClassWarship126],
            resourceArea: activeResources(3),
            play: [{ card: unit(), damage: 1 }],
            shieldArea: shield ? [unit()] : [],
          },
          { play: [{ card: unit(), damage: 1 }, { card: unit(), damage }, unit()] },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(p.deployBase(gd06SkipjackClassWarship126));
        expect(p.getHand()).toHaveLength(shield ? 1 : 0);
        expect(p.shieldCount()).toBe(0);
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
          ids[2]!,
          p.getCardsInZone("battleArea")[0]!,
        ]);
        expect(op.getDamage(ids[0]!)).toBe(1);
        if (damage === 3) expect(op.getCardZone(ids[1]!)).toBe(`trash:${PLAYER_TWO}`);
        else expect(op.getDamage(ids[1]!)).toBe(2);
      },
    );
    it("takes the Shield with only enemy Gjallarhorn and never deals damage", () => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06SkipjackClassWarship126],
          resourceArea: activeResources(3),
          play: [createMockUnit({ traits: ["tekkadan"] })],
          shieldArea: [createMockUnit()],
        },
        { play: [{ card: createMockUnit({ hp: 4, traits: ["gjallarhorn"] }), damage: 1 }] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployBase(gd06SkipjackClassWarship126));
      expect(p.getHand()).toHaveLength(1);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(op.getDamage(op.getCardsInZone("battleArea")[0]!)).toBe(1);
    });
  });
});
