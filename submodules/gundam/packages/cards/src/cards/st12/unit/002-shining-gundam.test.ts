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
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st12ShiningGundam002 } from "./002-shining-gundam.ts";

/** @behavioral-proof complete */
describe("Shining Gundam (ST12-002)", () => {
  describePlayLimits(st12ShiningGundam002, 5, 4);
  describe("【Deploy】Choose 1 friendly Unit with 5 or more AP. It gains <Breach 3> during this turn. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)", () => {
    it.each([0, 1])("selects one Unit at 5 or more AP and stacks Breach on top of %i", (breach) => {
      const attacker = createMockUnit({
        ap: 5,
        keywordEffects: breach ? [{ keyword: "Breach", value: 1 }] : [],
      });
      const game = GundamTestEngine.create(
        {
          hand: [st12ShiningGundam002],
          play: [attacker, createMockUnit({ ap: 4 }), createMockUnit({ ap: 6 })],
          resourceArea: [...activeResources(4), ...restedResources(1)],
          deck: 5,
        },
        {
          play: [
            { card: createMockUnit({ ap: 0, hp: 3 }), exhausted: true },
            createMockUnit({ ap: 5 }),
          ],
          baseSection: [createMockBase({ hp: 9 })],
          deck: 6,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(st12ShiningGundam002));
      const ids = p.getCardsInZone("battleArea"),
        enemy = op.getCardsInZone("battleArea");
      chooseSingleTarget(p, op, [ids[0]!, ids[2]!, ids[3]!], ids[0]!, [ids[1]!, enemy[1]!]);
      expect(p.getVisibleCard(ids[2]!)?.keywords).not.toContain("Breach");
      expectSuccess(p.enterBattle(attacker, enemy[0]!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getDamage(op.getCardsInZone("baseSection")[0]!)).toBe(3 + breach);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(p.getVisibleCard(attacker)?.keywords.includes("Breach")).toBe(breach === 1);
    });
  });
});
