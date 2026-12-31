import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06RivalryWithRoux112 } from "./112-rivalry-with-roux.ts";

/** @behavioral-proof complete */
describe("Rivalry with Roux (GD06-112)", () => {
  describeCommandLimits(gd06RivalryWithRoux112, 3, 1, "action");
  describePilotCommand(gd06RivalryWithRoux112, "Elle Vianno", 3, 1);
  describe("【Action】Choose 1 enemy Unit battling a friendly (AEUG) Unit. Deal 2 damage to it.", () => {
    function fight(aeug = true, counter = false) {
      const host = createMockUnit({ ap: 1, hp: 7, traits: aeug ? ["aeug"] : ["titans"] });
      const foe = createMockUnit({ ap: 1, hp: 7, traits: ["aeug"] });
      const game = GundamTestEngine.create(
        {
          hand: [gd06RivalryWithRoux112],
          resourceArea: activeResources(3),
          play: [{ card: host, exhausted: counter }, createMockUnit({ traits: ["aeug"] })],
        },
        { play: [{ card: foe, exhausted: !counter }, createMockUnit({ traits: ["aeug"] })] },
        { initialActivePlayer: counter ? PLAYER_TWO : PLAYER_ONE },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea");
      if (counter) {
        expectSuccess(op.enterBattle(foe, ids[0]!));
        expectSuccess(p.passBlock());
      } else {
        expectSuccess(p.enterBattle(host, targets[0]!));
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
      }
      return { p, op, ids, targets };
    }
    it.each([true, false])(
      "deals 2 only to the enemy battling your AEUG Unit (defending=%s)",
      (counter) => {
        const { p, op, ids, targets } = fight(true, counter);
        expectSuccess(p.playCommand(gd06RivalryWithRoux112));
        chooseSingleTarget(p, op, [targets[0]!], targets[0]!, [targets[1]!, ids[0]!]);
        expect(op.getDamage(targets[0]!)).toBe(2);
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(op.getDamage(targets[0]!)).toBe(3);
        expect(op.getDamage(targets[1]!)).toBe(0);
      },
    );
    it("neither a spectator nor an enemy AEUG qualifies", () => {
      const { p } = fight(false);
      expectFailure(p.playCommand(gd06RivalryWithRoux112), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
  });
});
