import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describeCommandLimits,
  describePilotCommand,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06CrybabyPoe121 } from "./121-crybaby-poe.ts";

/** @behavioral-proof complete */
describe("Crybaby Poe (GD06-121)", () => {
  describeCommandLimits(gd06CrybabyPoe121, 3, 1, "action");
  describePilotCommand(gd06CrybabyPoe121, "Poe Aijee", 3, 1);
  describe("【Action】Choose 1 enemy Unit. It gets AP-2 during this battle. If it has<High-Maneuver>, AP-6 instead.", () => {
    function setup() {
      const attacker = createMockUnit({
        hp: 10,
        ap: 8,
        keywordEffects: [{ keyword: "HighManeuver" }],
      });
      const other = createMockUnit({ hp: 10, ap: 8 });
      const host = createMockUnit({ hp: 10, ap: 1 });
      const game = GundamTestEngine.create(
        { play: [attacker, other] },
        {
          hand: [gd06CrybabyPoe121],
          play: [{ card: host, exhausted: true }],
          resourceArea: [...activeResources(1), ...restedResources(2)],
        },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO),
        own = p2.getCardsInZone("battleArea")[0]!;
      expectSuccess(p1.enterBattle(attacker, own));
      expectSuccess(p2.passBlock());
      expectSuccess(p2.playCommand(gd06CrybabyPoe121));
      return { p1, p2, attacker, other, host, own, ids: p1.getCardsInZone("battleArea") };
    }
    it("replaces minus two with minus six on High-Maneuver and expires at battle end", () => {
      const { p1, p2, ids, host, attacker, other } = setup();
      expectSuccess(p2.resolveEffect({ targets: [ids[0]!] }));
      expect(p1.getVisibleCard(attacker)?.effectiveAp).toBe(2);
      expect(p1.getVisibleCard(other)?.effectiveAp).toBe(8);
      expect(p2.getCardZone(gd06CrybabyPoe121)).toBe(`trash:${PLAYER_TWO}`);
      expectSuccess(p1.passBattleAction());
      expectSuccess(p2.passBattleAction());
      expect(p2.getDamage(host)).toBe(2);
      expect(p1.getVisibleCard(attacker)?.effectiveAp).toBe(8);
    });
    it("applies only minus two to the chosen ordinary Unit", () => {
      const { p1, p2, ids, attacker, other } = setup();
      expectSuccess(p2.resolveEffect({ targets: [ids[1]!] }));
      expect(p1.getVisibleCard(attacker)?.effectiveAp).toBe(8);
      expect(p1.getVisibleCard(other)?.effectiveAp).toBe(6);
    });
    it("rejects its controller's Unit", () => {
      const { p2, own, ids } = setup();
      expectFailure(p2.resolveEffect({ targets: [own] }), "ILLEGAL_TARGET");
      expectSuccess(p2.resolveEffect({ targets: [ids[1]!] }));
    });
    it("cannot activate without an enemy Unit", () => {
      const game = GundamTestEngine.create({
        hand: [gd06CrybabyPoe121],
        resourceArea: activeResources(3),
      });
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO);
      expectSuccess(p1.passPhase());
      expectSuccess(p2.passActionStep());
      expectFailure(p1.playCommand(gd06CrybabyPoe121), "NO_LEGAL_TARGETS");
    });
  });
});
