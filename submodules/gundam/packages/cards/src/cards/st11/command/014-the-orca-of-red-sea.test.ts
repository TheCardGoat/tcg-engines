import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockCommand,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st11TheOrcaOfRedSea014 } from "./014-the-orca-of-red-sea.ts";

/** @behavioral-proof complete */
describe("The Orca of Red Sea (ST11-014)", () => {
  describeCommandLimits(st11TheOrcaOfRedSea014, 3, 1, "action");
  describePilotCommand(st11TheOrcaOfRedSea014, "Marco Morassim", 3, 1);
  describe("【Action】Choose 1 friendly (Marine) Unit. Enemy Units can't choose it as their attack target this turn. 【Pilot】[Marco Morassim]", () => {
    it("protects the chosen Marine from subsequent attacks for this turn only", () => {
      const game = GundamTestEngine.create(
        {
          play: [createMockUnit({ ap: 1 }), createMockUnit({ ap: 1, traits: ["marine"] })],
          deck: 5,
          shieldArea: Array.from({ length: 5 }, () => createMockCommand()),
        },
        {
          hand: [st11TheOrcaOfRedSea014],
          resourceArea: [...activeResources(1), ...restedResources(2)],
          deck: 5,
          shieldArea: Array.from({ length: 5 }, () => createMockCommand()),
          play: ["marine", "marine", "zaft"].map((trait) => ({
            card: createMockUnit({ traits: [trait], hp: 5 }),
            exhausted: true,
          })),
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const attackers = p.getCardsInZone("battleArea"),
        defenders = op.getCardsInZone("battleArea");
      const chosen = defenders[1]!,
        next = attackers[1]!;
      expect(p.getLegalAttackTargets(next)).toContain(chosen);
      expectSuccess(p.enterBattle(attackers[0]!, "direct"));
      expectSuccess(op.passBlock());
      expectSuccess(op.playCommand(st11TheOrcaOfRedSea014));
      chooseSingleTarget(op, p, defenders.slice(0, 2), chosen, [next, defenders[2]!]);
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getLegalAttackTargets(next)).not.toContain(chosen);
      expect(p.getLegalAttackTargets(next)).toEqual(
        expect.arrayContaining([defenders[0], defenders[2], "direct"]),
      );
      expectFailure(p.enterBattle(next, chosen));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      restUnitsByAttackingDirectly(game, PLAYER_TWO, [chosen]);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expect(p.getLegalAttackTargets(next)).toContain(chosen);
      expectSuccess(p.enterBattle(next, chosen));
    });
  });
});
