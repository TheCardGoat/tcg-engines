import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06VeteransJoiningForces117 } from "./117-veterans-joining-forces.ts";

/** @behavioral-proof complete */
describe("Veterans Joining Forces (GD06-117)", () => {
  describeCommandLimits(gd06VeteransJoiningForces117, 3, 1, "action");
  describePilotCommand(gd06VeteransJoiningForces117, "Karius", 3, 1);
  describe("【Action】Choose 1 rested friendly (Delaz Fleet) Unit. Change a battling enemy Unit's attack target to it.", () => {
    it.each(["direct", "different", "same"] as const)(
      "Q545 permits changing the enemy attack to a rested Delaz Unit, including the original target (%s)",
      (mode) => {
        const unit = () => createMockUnit({ traits: ["delaz fleet"], ap: 1, hp: 5 });
        const game = GundamTestEngine.create(
          {
            hand: [gd06VeteransJoiningForces117],
            resourceArea: activeResources(3),
            shieldArea: [createMockUnit()],
            play: [
              { card: unit(), exhausted: true },
              { card: unit(), exhausted: true },
              unit(),
              { card: createMockUnit({ traits: ["zeon"] }), exhausted: true },
            ],
          },
          { play: [createMockUnit({ traits: ["delaz fleet"], ap: 3, hp: 4 })] },
          { initialActivePlayer: PLAYER_TWO },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          foe = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(
          op.enterBattle(foe, mode === "direct" ? "direct" : ids[mode === "same" ? 1 : 0]!),
        );
        expectSuccess(p.passBlock());
        expectSuccess(p.playCommand(gd06VeteransJoiningForces117));
        chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [ids[2]!, ids[3]!, foe]);
        expect(p.getBoardView().pendingCombat?.target).toBe(ids[1]);
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getDamage(ids[1]!)).toBe(3);
        expect(p.getDamage(ids[0]!)).toBe(0);
        expect(op.getDamage(foe)).toBe(1);
        expect(p.shieldCount()).toBe(1);
      },
    );
  });
});
