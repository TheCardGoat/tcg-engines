import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  createMockCommand,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06GquuuuuuxOmegaPsycommuReleased003 } from "./003-gquuuuuux-omega-psycommu-released.ts";

/** @behavioral-proof complete */
describe("GQuuuuuuX (Omega Psycommu Released) (GD06-003)", () => {
  describePlayLimits(gd06GquuuuuuxOmegaPsycommuReleased003, 6, 4);

  // No selection. The hand contributes its count, never the identities of hidden cards.
  describe("Increase this Unit's AP by an amount equal to the number of cards in your hand.", () => {
    it("recalculates after the Unit leaves the hand and again when another card is played", () => {
      const cheap = createMockUnit({ level: 0, cost: 0 });
      const game = GundamTestEngine.create(
        {
          hand: [
            gd06GquuuuuuxOmegaPsycommuReleased003,
            cheap,
            createMockCommand(),
            createMockBase(),
          ],
          resourceArea: [...activeResources(4), ...restedResources(2)],
        },
        { hand: [createMockPilot()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06GquuuuuuxOmegaPsycommuReleased003));
      expect(p.getCardZone(gd06GquuuuuuxOmegaPsycommuReleased003)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getVisibleCard(gd06GquuuuuuxOmegaPsycommuReleased003)?.effectiveAp).toBe(5);
      expectSuccess(p.deployUnit(cheap));
      expect(p.getVisibleCard(gd06GquuuuuuxOmegaPsycommuReleased003)?.effectiveAp).toBe(4);
      expect(
        game.asPlayer(PLAYER_TWO).getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp,
      ).toBe(4);
    });
    it("does not count the opposing hand", () => {
      const game = GundamTestEngine.create(
        { hand: [gd06GquuuuuuxOmegaPsycommuReleased003], resourceArea: activeResources(6) },
        { hand: [createMockPilot(), createMockBase()] },
      );
      expectSuccess(game.asPlayer(PLAYER_ONE).deployUnit(gd06GquuuuuuxOmegaPsycommuReleased003));
      expect(
        game.asPlayer(PLAYER_ONE).getVisibleCard(gd06GquuuuuuxOmegaPsycommuReleased003)
          ?.effectiveAp,
      ).toBe(2);
    });
  });
  describe("【Attack】If another friendly (Alphacide) Unit is in play and you have 5 or less cards in your hand, draw 1.", () => {
    function attack(hand: number, ally = true) {
      const enemy = createMockUnit({ ap: 0, hp: 12, traits: ["alphacide"] });
      const friend = createMockUnit({ traits: ally ? ["alphacide"] : ["zeon"] });
      const engine = GundamTestEngine.create(
        {
          hand: Array.from({ length: hand }, () => createMockCommand()),
          deck: 6,
          play: [gd06GquuuuuuxOmegaPsycommuReleased003, friend],
        },
        { play: [{ card: enemy, exhausted: true }] },
      );
      const p = engine.asPlayer(PLAYER_ONE),
        op = engine.asPlayer(PLAYER_TWO);
      expectSuccess(
        p.enterBattle(gd06GquuuuuuxOmegaPsycommuReleased003, op.getCardsInZone("battleArea")[0]!),
      );
      return { p, op, enemy };
    }
    it("draws at five cards and applies the new AP in the same battle", () => {
      const { p, op, enemy } = attack(5);
      expect(p.getHand()).toHaveLength(6);
      expect(p.getCardsInZone("deck")).toHaveLength(5);
      expect(p.getVisibleCard(gd06GquuuuuuxOmegaPsycommuReleased003)?.effectiveAp).toBe(8);
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getDamage(enemy)).toBe(8);
    });
    it("draws from an empty hand with another Alphacide Unit", () =>
      expect(attack(0).p.getHand()).toHaveLength(1));
    it("does not draw with six cards already in hand", () =>
      expect(attack(6).p.getHand()).toHaveLength(6));
    it("does not count itself or an enemy Alphacide Unit", () =>
      expect(attack(4, false).p.getHand()).toHaveLength(4));
  });
});
