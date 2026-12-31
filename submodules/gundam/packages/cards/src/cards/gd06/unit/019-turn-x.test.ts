import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd03GundamSandrockCustom025 } from "../../gd03/unit/025-gundam-sandrock-custom.ts";
import { gd06GodOfWarGhingnham109 } from "../command/109-god-of-war-ghingnham.ts";
import { st11Zno004 } from "../../st11/unit/004-zno.ts";
import { gd06TurnX019 } from "./019-turn-x.ts";

/** @behavioral-proof complete */
describe("Turn X (GD06-019)", () => {
  describePlayLimits(gd06TurnX019, 8, 7);

  function begin(withSandrock = false) {
    const other = createMockUnit({ traits: ["maganac corps"] });
    const enemy = createMockUnit({ ap: 3, hp: 4 });
    const game = GundamTestEngine.create(
      {
        play: [
          gd06TurnX019,
          { card: other, exhausted: true },
          ...(withSandrock ? [gd03GundamSandrockCustom025] : []),
        ],
        deck: 6,
      },
      { baseSection: [createMockBase({ hp: 9 })], play: [enemy], deck: 6 },
    );
    const p = game.asPlayer(PLAYER_ONE),
      op = game.asPlayer(PLAYER_TWO);
    const [source, decoy] = p.getCardsInZone("battleArea");
    expectSuccess(p.enterBattle(gd06TurnX019, "direct"));
    expectSuccess(op.passBlock());
    expectSuccess(op.passBattleAction());
    expectSuccess(p.passBattleAction());
    const parts = p.getCardsInZone("battleArea").slice(withSandrock ? 3 : 2);
    passTurnThroughPublicMoves(game, PLAYER_ONE);
    const attacker = op.getCardsInZone("battleArea")[0]!;
    return { game, p, op, source: source!, decoy: decoy!, parts, attacker };
  }
  describe("Enemy Units choose one of your rested Unit tokens as their attack target if possible when attacking.", () => {
    it.each([0, 1])("offers both rested tokens and allows choosing option %i", (i) => {
      const { parts, op, attacker, decoy, source } = begin();
      expect(parts).toHaveLength(2);
      expect(op.getLegalAttackTargets(attacker)).toEqual(parts);
      expectFailure(op.enterBattle(attacker, decoy), "INVALID_TARGET");
      expectFailure(op.enterBattle(attacker, source), "INVALID_TARGET");
      expectFailure(op.enterBattle(attacker, "direct"), "INVALID_TARGET");
      expectSuccess(op.enterBattle(attacker, parts[i]!));
    });
    it("Q495 lets the attacker choose between tokens and a rested Unit attracted by another effect", () => {
      const { parts, op, attacker, decoy, source } = begin(true);
      expect(parts).toHaveLength(2);
      expect(new Set(op.getLegalAttackTargets(attacker))).toEqual(new Set([...parts, decoy]));
      expectFailure(op.enterBattle(attacker, source), "INVALID_TARGET");
      expectFailure(op.enterBattle(attacker, "direct"), "INVALID_TARGET");
      expectSuccess(op.enterBattle(attacker, decoy));
    });
    it("does not attract attacks to a non-token with the same trait", () => {
      const decoy = createMockUnit({ traits: ["ghingnham fleet"] });
      const enemy = createMockUnit();
      const game = GundamTestEngine.create(
        { play: [enemy], deck: 5 },
        { play: [gd06TurnX019, { card: decoy, exhausted: true }], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.enterBattle(enemy, "direct"));
    });
    it("ignores active Unit tokens", () => {
      const { game, p, op, attacker, parts } = begin();
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(parts.map((id) => p.isExhausted(id))).toEqual([false, false]);
      expectSuccess(op.enterBattle(attacker, "direct"));
    });
  });
  describe("【Attack】If you have no (Ghingnham Fleet) Unit tokens in play, deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token and 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.", () => {
    it("deploys two different rested parts on attack even with a non-token Ghingnham Fleet Unit present", () => {
      const { p, parts } = begin();
      expect(parts.map((id) => p.getVisibleDefinition(id))).toMatchObject([
        {
          name: "Turn X (Arms)",
          cardNumber: "T-031",
          ap: 2,
          hp: 3,
          traits: ["ghingnham fleet", "long-range weapon"],
        },
        {
          name: "Turn X (Legs)",
          cardNumber: "T-032",
          ap: 3,
          hp: 2,
          traits: ["ghingnham fleet", "long-range weapon"],
        },
      ]);
      expect(parts.map((id) => p.isExhausted(id))).toEqual([true, true]);
    });
    it.each([0, 1])(
      "does not deploy either part when there is already one Ghingnham Fleet token (%i)",
      (index) => {
        const game = GundamTestEngine.create(
          {
            play: [gd06TurnX019],
            hand: [gd06GodOfWarGhingnham109],
            resourceArea: activeResources(4),
            deck: 4,
          },
          { deck: 4 },
        );
        const p = game.asPlayer(PLAYER_ONE);
        expectSuccess(p.playCommand(gd06GodOfWarGhingnham109));
        expectSuccess(p.resolveEffect({ chooseOneAnswers: { 0: index } }));
        const before = p.getCardsInZone("battleArea");
        expect(before).toHaveLength(2);
        expectSuccess(p.enterBattle(gd06TurnX019, "direct"));
        expect(p.getCardsInZone("battleArea")).toEqual(before);
      },
    );
    it("creates both parts alongside a different rested token and attracts attacks to all three", () => {
      const game = GundamTestEngine.create(
        { play: [gd06TurnX019], hand: [st11Zno004], resourceArea: activeResources(3), deck: 4 },
        {
          play: [createMockUnit()],
          baseSection: [createMockBase({ hp: 8 })],
          deck: 4,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(st11Zno004));
      expectSuccess(p.enterBattle(gd06TurnX019, "direct"));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      const tokens = p.getCardsInZone("battleArea").slice(2);
      expect(tokens).toHaveLength(3);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(op.getLegalAttackTargets(op.getCardsInZone("battleArea")[0]!)).toEqual(tokens);
    });
  });
});
