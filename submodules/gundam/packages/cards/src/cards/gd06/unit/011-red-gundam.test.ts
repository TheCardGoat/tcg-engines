import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06RedGundam011 } from "./011-red-gundam.ts";

/** @behavioral-proof complete */
describe("Red Gundam (GD06-011)", () => {
  describePlayLimits(gd06RedGundam011, 5, 4);

  // All friendly Units receive the grant. There is no selection.
  describe("【When Linked】All your Units gain<Repair 1> during this turn.", () => {
    function setup(link = true) {
      const ally = createMockUnit({ hp: 6 }),
        enhanced = createMockUnit({ hp: 6, keywordEffects: [{ keyword: "Repair", value: 1 }] }),
        enemy = createMockUnit({ hp: 6 });
      const pilot = createMockPilot({ traits: link ? ["newtype"] : ["other"] });
      const engine = GundamTestEngine.create(
        {
          play: [
            { card: gd06RedGundam011, damage: 3 },
            { card: ally, damage: 3 },
            { card: enhanced, damage: 3 },
          ],
          hand: [pilot],
          deck: 6,
          resourceArea: activeResources(1),
        },
        { play: [{ card: enemy, damage: 3 }], deck: 6 },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      expectSuccess(p1.assignPilot(pilot, gd06RedGundam011));
      expect(p1.getDamage(gd06RedGundam011)).toBe(3);
      expect(p2.getVisibleCard(enemy)?.keywords).toEqual([]);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      return { engine, p1, p2, ally, enhanced, enemy };
    }
    it("heals the source and an unrelated friendly Unit by one each", () => {
      const { p1, ally } = setup();
      expect(p1.getDamage(gd06RedGundam011)).toBe(2);
      expect(p1.getDamage(ally)).toBe(2);
    });
    it("adds one to another Unit's own Repair", () => {
      const { p1, enhanced } = setup();
      expect(p1.getDamage(enhanced)).toBe(1);
    });
    it("excludes the opponent's damaged Unit", () => {
      const { p2, enemy } = setup();
      expect(p2.getDamage(enemy)).toBe(3);
    });
    it("does not trigger when the Pilot lacks Newtype", () => {
      const { p1, ally, enhanced } = setup(false);
      expect(p1.getDamage(gd06RedGundam011)).toBe(3);
      expect(p1.getDamage(ally)).toBe(3);
      expect(p1.getDamage(enhanced)).toBe(2);
    });
    it("expires after the turn of the Link", () => {
      const { engine, p1, ally } = setup();
      passTurnThroughPublicMoves(engine, PLAYER_TWO);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      expect(p1.getDamage(gd06RedGundam011)).toBe(2);
      expect(p1.getDamage(ally)).toBe(2);
    });
    it("deployment alone does not grant Repair", () => {
      const ally = createMockUnit({ hp: 6 });
      const engine = GundamTestEngine.create(
        {
          hand: [gd06RedGundam011],
          play: [{ card: ally, damage: 2 }],
          resourceArea: [...activeResources(4), ...restedResources(1)],
          deck: 5,
        },
        { deck: 5 },
      );
      const p = engine.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06RedGundam011));
      expect(p.getCardZone(gd06RedGundam011)).toBe(`battleArea:${PLAYER_ONE}`);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      expect(p.getDamage(ally)).toBe(2);
    });
  });
});
