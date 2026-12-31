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
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06ElpeoPle084 } from "./084-elpeo-ple.ts";

/** @behavioral-proof complete */
describe("Elpeo Ple (GD06-084)", () => {
  describePlayLimits(gd06ElpeoPle084, 3, 1);
  describePilotBurst(gd06ElpeoPle084);

  // The grant counts matching Units on resolution. Only the paired Unit gains Breach.
  describe("【When Paired】During this turn, this Unit gains the same number of<Breach 1> as the number of (Neo Zeon)/(Long-Range Weapon) Units you have in play.", () => {
    function setup(traits: string[][], printed = false) {
      const host = createMockUnit({
        ap: 2,
        hp: 6,
        traits: traits[0]!,
        keywordEffects: printed ? [{ keyword: "Breach", value: 1 }] : [],
      });
      const defender = createMockUnit({ ap: 1, hp: 1, traits: ["neo zeon"] }),
        base = createMockBase({ hp: 9 });
      const later = createMockUnit({ traits: ["neo zeon"], level: 0, cost: 0 });
      const engine = GundamTestEngine.create(
        {
          hand: [gd06ElpeoPle084, later],
          play: [host, ...traits.slice(1).map((group) => createMockUnit({ traits: group }))],
          deck: 6,
          resourceArea: [...activeResources(1), ...restedResources(2)],
        },
        { play: [{ card: defender, exhausted: true }], baseSection: [base], deck: 6 },
      );
      const p = engine.asPlayer(PLAYER_ONE),
        op = engine.asPlayer(PLAYER_TWO),
        id = p.getHand()[0]!;
      expectSuccess(p.assignPilot(gd06ElpeoPle084, host));
      expect(p.getPilotId(host)).toBe(id);
      expect(p.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      return { p, op, engine, host, later, defender, base };
    }
    it("counts either trait, counts a dual-trait Unit once and excludes enemies", () => {
      const { p, op, host, base, defender } = setup([
        ["neo zeon"],
        ["long-range weapon"],
        ["neo zeon", "long-range weapon"],
        [],
      ]);
      expectSuccess(p.enterBattle(host, op.getCardsInZone("battleArea")[0]!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getCardZone(defender)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(base)).toBe(3);
    });
    it("does not grant a zero-value keyword with no friendly match", () => {
      const { p, host } = setup([[], ["zeon"]]);
      expect(p.getVisibleCard(host)?.keywords).not.toContain("Breach");
    });
    it("adds the grant to printed Breach", () => {
      const { p, host } = setup([[], ["long-range weapon"]], true);
      expect(p.getVisibleCard(host)?.keywordEffects).toEqual([{ keyword: "Breach", value: 2 }]);
    });
    it("does not count a later deployment or grant Breach to it", () => {
      const { p, host, later } = setup([["neo zeon"]]);
      expectSuccess(p.deployUnit(later));
      expect(p.getVisibleCard(host)?.keywordEffects).toEqual([{ keyword: "Breach", value: 1 }]);
      expect(p.getVisibleCard(later)?.keywords).toEqual([]);
    });
    it("expires at the end of the turn", () => {
      const { engine, p, host } = setup([[], ["neo zeon"]]);
      expect(p.getVisibleCard(host)?.keywords).toContain("Breach");
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      expect(p.getVisibleCard(host)?.keywords).toEqual([]);
    });
  });
});
