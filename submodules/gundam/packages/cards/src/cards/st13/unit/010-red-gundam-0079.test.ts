import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st13RedGundam0079010 } from "./010-red-gundam-0079.ts";

/** @behavioral-proof complete */
describe("Red Gundam (0079) (ST13-010)", () => {
  describePlayLimits(st13RedGundam0079010, 5, 4);
  describe("【Activate･Main】【Once per Turn】Destroy 1 friendly Unit token：This Unit gains <Breach 3> during this turn.", () => {
    function board(tokens = true) {
      const token = () => ({ card: createMockUnit({ hp: 1, ap: 1 }), isToken: true });
      const base = createMockBase({ hp: 8 });
      const game = GundamTestEngine.create(
        {
          play: [st13RedGundam0079010, createMockUnit(), ...(tokens ? [token(), token()] : [])],
          deck: 4,
        },
        {
          play: [{ card: createMockUnit({ hp: 1, ap: 0 }), exhausted: true }, token()],
          deck: 4,
          baseSection: [base],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea");
      return { game, p, op, base, ids, targets };
    }
    it("destroys exactly one friendly token as payment, gains Breach 3 once and loses it after the turn", () => {
      const { game, p, op, base, ids, targets } = board();
      expect(
        p.getMoveProcedure("activateAbility", { cardId: ids[0], effectIndex: 0 }),
      ).toMatchObject([
        {
          kind: "selectTarget",
          role: "cost",
          candidateIds: ids.slice(2),
          minTargets: 1,
          maxTargets: 1,
        },
      ]);
      expectSuccess(p.activateAbility(st13RedGundam0079010, 0, { targets: [ids[3]!] }));
      expect(p.getCardsInZone("battleArea")).toEqual(ids.slice(0, 3));
      expect(p.getCardsInZone("trash")).not.toContain(ids[3]);
      expectFailure(
        p.activateAbility(st13RedGundam0079010, 0, { targets: [ids[2]!] }),
        "ABILITY_LIMIT_REACHED",
      );
      expect(p.getCardsInZone("battleArea")).toContain(ids[2]);
      expect(p.getVisibleCard(ids[0]!)?.keywords).toContain("Breach");
      resolveUnitBattle(game, PLAYER_ONE, ids[0]!, targets[0]!);
      expect(op.getDamage(base)).toBe(3);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(p.getVisibleCard(ids[0]!)?.keywords).not.toContain("Breach");
    });
    it("cannot use an ordinary card, an enemy token or two tokens", () => {
      const { p, ids, targets } = board();
      for (const group of [[ids[1]!], [targets[1]!], ids.slice(2), []])
        expectFailure(p.activateAbility(st13RedGundam0079010, 0, { targets: group }));
      expect(p.getCardsInZone("battleArea")).toEqual(ids);
      expect(p.getVisibleCard(ids[0]!)?.keywords).not.toContain("Breach");
    });
    it("has no activation when only the opponent controls a token", () => {
      const { p, ids } = board(false);
      expect(p.getMoveProcedure("activateAbility", { cardId: ids[0] })).toEqual([]);
      expectFailure(p.activateAbility(st13RedGundam0079010, 0), "COST_NOT_PAYABLE");
    });
  });
});
