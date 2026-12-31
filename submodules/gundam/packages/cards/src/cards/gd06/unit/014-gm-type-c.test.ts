import { expectEstablishedBlock } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06GmTypeC014 } from "./014-gm-type-c.ts";

/** @behavioral-proof complete */
describe("GM Type C (GD06-014)", () => {
  describePlayLimits(gd06GmTypeC014, 2, 1);

  // Continuous grant. Count only enemy Units, with no target selection.
  describe("While 3 or more enemy Units are in play, this Unit gains<Blocker>.", () => {
    function setup(count: number, extras = false, rested = false) {
      const attacker = createMockUnit({ ap: 1 });
      const game = GundamTestEngine.create(
        {
          play: [
            attacker,
            ...Array.from({ length: count - 1 }, () => ({
              card: createMockUnit(),
              exhausted: true,
            })),
          ],
          baseSection: extras ? [createMockBase()] : [],
        },
        {
          play: [
            { card: gd06GmTypeC014, exhausted: rested },
            ...(extras ? [createMockUnit(), createMockUnit()] : []),
          ],
        },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO);
      expectSuccess(p1.enterBattle(attacker, "direct"));
      return p2;
    }
    it("counts three including rested enemy Units", () => {
      const p = setup(3);
      expectSuccess(p.declareBlock(gd06GmTypeC014));
      expect(p.isExhausted(gd06GmTypeC014)).toBe(true);
    });
    it("can still block above the threshold", () =>
      expectSuccess(setup(4).declareBlock(gd06GmTypeC014)));
    it("cannot intercept with only two enemies", () => {
      const p = setup(2);
      expectFailure(p.declareBlock(gd06GmTypeC014), "CANNOT_BLOCK_DIRECT");
      expect(p.isExhausted(gd06GmTypeC014)).toBe(false);
    });
    it("excludes enemy Bases and friendly Units", () =>
      expectFailure(setup(2, true).declareBlock(gd06GmTypeC014), "CANNOT_BLOCK_DIRECT"));
    it("must be active to block", () =>
      expectFailure(setup(3, false, true).declareBlock(gd06GmTypeC014), "CANNOT_BLOCK"));
    it("can intercept immediately after the turn of deployment", () => {
      const attacker = createMockUnit({ ap: 1, hp: 4 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06GmTypeC014],
          resourceArea: [...activeResources(1), ...restedResources(1)],
          deck: 5,
        },
        { play: [attacker, createMockUnit(), createMockUnit()], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06GmTypeC014));
      expect(p.getCardZone(gd06GmTypeC014)).toBe(`battleArea:${PLAYER_ONE}`);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.enterBattle(attacker, "direct"));
      expectSuccess(p.declareBlock(gd06GmTypeC014));
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getCardZone(gd06GmTypeC014)).toBe(`trash:${PLAYER_ONE}`);
      expect(op.getDamage(attacker)).toBe(2);
    });
    it("keeps the block after losing the required condition", () =>
      expectEstablishedBlock(gd06GmTypeC014, { enemyCount: 3 }));
  });
});
