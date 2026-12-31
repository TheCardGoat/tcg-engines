import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { st13GundamAerial006 } from "./006-gundam-aerial.ts";

/** @behavioral-proof complete */
describe("Gundam Aerial (ST13-006)", () => {
  describePlayLimits(st13GundamAerial006, 6, 5);
  describe("【During Pair】【Attack】If you are attacking the enemy player, choose 1 enemy Unit. Deal 2 damage to it.", () => {
    it.each([
      { paired: true, direct: true },
      { paired: false, direct: true },
      { paired: true, direct: false },
    ])("requires a Pair, even if not linked, and a player attack (%o)", ({ paired, direct }) => {
      const pilot = createMockPilot({
        name: "Not a Link",
        cost: 0,
        level: 1,
        apBonus: 0,
        hpBonus: 0,
      });
      const game = GundamTestEngine.create(
        {
          play: [st13GundamAerial006],
          hand: [pilot],
          resourceArea: activeResources(1),
        },
        {
          play: [{ card: createMockUnit({ hp: 9 }), exhausted: true }, createMockUnit({ hp: 4 })],
          shieldArea: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      if (paired) expectSuccess(p.assignPilot(pilot, st13GundamAerial006));
      const targets = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(st13GundamAerial006, direct ? "direct" : targets[0]!));
      if (paired && direct)
        chooseSingleTarget(p, op, targets, targets[1]!, [p.getCardsInZone("battleArea")[0]!]);
      else expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(op.getDamage(targets[1]!)).toBe(paired && direct ? 2 : 0);
    });
  });
  describe("【Activate･Action】【Once per Turn】Rest 1 friendly Unit：Choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.", () => {
    function windowWithTargets() {
      const game = GundamTestEngine.create(
        {
          play: [
            st13GundamAerial006,
            createMockUnit({ level: 1 }),
            { card: createMockUnit({ level: 1 }), exhausted: true },
          ],
        },
        { play: [3, 4, 5].map((level) => createMockUnit({ level, hp: 3 })) },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      return {
        p,
        op,
        ids: p.getCardsInZone("battleArea"),
        targets: op.getCardsInZone("battleArea"),
      };
    }
    it.each([0, 1])("can rest either the source or a friendly Unit as the cost (%i)", (index) => {
      const { p, op, ids, targets } = windowWithTargets();
      expectSuccess(p.activateAbility(st13GundamAerial006, 0, { targets: [ids[index]!] }));
      expect(p.isExhausted(ids[index]!)).toBe(true);
      expect(p.isExhausted(ids[1 - index]!)).toBe(false);
      chooseSingleTarget(p, op, targets.slice(0, 2), targets[1]!, [targets[2]!, ids[0]!]);
      expect(op.getDamage(targets[1]!)).toBe(1);
      expectSuccess(op.passActionStep());
      expectFailure(
        p.activateAbility(st13GundamAerial006, 0, { targets: [ids[1 - index]!] }),
        "ABILITY_LIMIT_REACHED",
      );
    });
    it("rejects a rested or extra cost Unit and an enemy over Lv.4 before spending", () => {
      const { p, ids, targets } = windowWithTargets();
      expectFailure(p.activateAbility(st13GundamAerial006, 0, { targets: [ids[2]!, targets[0]!] }));
      expectFailure(
        p.activateAbility(st13GundamAerial006, 0, { targets: [ids[1]!, ids[0]!, targets[0]!] }),
      );
      expectFailure(p.activateAbility(st13GundamAerial006, 0, { targets: [ids[1]!, targets[2]!] }));
      expect(p.isExhausted(ids[0]!)).toBe(false);
      expect(p.isExhausted(ids[1]!)).toBe(false);
    });
  });
});
