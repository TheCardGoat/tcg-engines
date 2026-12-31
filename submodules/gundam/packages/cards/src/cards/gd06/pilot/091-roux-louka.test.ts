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
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06RouxLouka091 } from "./091-roux-louka.ts";

/** @behavioral-proof complete */
describe("Roux Louka (GD06-091)", () => {
  describePlayLimits(gd06RouxLouka091, 4, 1);
  describePilotBurst(gd06RouxLouka091);

  // No target choice. A destroyed defender checks Breach against the enemy Base.
  describe("While this Unit is (AEUG), it gains<Breach 1>.", () => {
    function fight({
      qualifies = true,
      extra = false,
      survives = false,
      allyAttacks = false,
    } = {}) {
      const host = createMockUnit({
        ap: 2,
        hp: 5,
        traits: qualifies ? ["aeug"] : [],
        keywordEffects: extra ? [{ keyword: "Breach", value: 2 }] : [],
      });
      const ally = createMockUnit({ ap: 3, hp: 5, traits: ["aeug"] });
      const defender = createMockUnit({ ap: 1, hp: survives ? 5 : 3 }),
        base = createMockBase({ hp: 6 });
      const engine = GundamTestEngine.create(
        {
          play: [host, ally],
          hand: [gd06RouxLouka091],
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        { play: [{ card: defender, exhausted: true }], baseSection: [base] },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO),
        id = p1.getHand()[0]!;
      expectSuccess(p1.assignPilot(gd06RouxLouka091, host));
      expect(p1.getPilotId(host)).toBe(id);
      expect(p1.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      expectSuccess(p1.enterBattle(allyAttacks ? ally : host, p2.getCardsInZone("battleArea")[0]!));
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p2.getCardZone(defender)).toBe(`${survives ? "battleArea" : "trash"}:${PLAYER_TWO}`);
      return p2.getDamage(base);
    }
    it("deals exactly one to the Base after destroying an enemy Unit", () =>
      expect(fight()).toBe(1));
    it("cannot use the Pilot's own trait instead of the host's", () =>
      expect(fight({ qualifies: false })).toBe(0));
    it("needs destruction, not damage alone", () => expect(fight({ survives: true })).toBe(0));
    it("does not grant Breach to a different AEUG Unit", () =>
      expect(fight({ allyAttacks: true })).toBe(0));
    it("adds one to existing Breach 2", () => expect(fight({ extra: true })).toBe(3));
  });
});
