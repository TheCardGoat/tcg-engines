import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06AmateYuzurihaMachu081 } from "./081-amate-yuzuriha-machu.ts";

/** @behavioral-proof complete */
describe("Amate Yuzuriha (Machu) (GD06-081)", () => {
  describePlayLimits(gd06AmateYuzurihaMachu081, 4, 1);
  describePilotBurst(gd06AmateYuzurihaMachu081);

  // No selection. Repair checks the host's trait at its controller's End Phase.
  describe("While this Unit is (Alphacide), it gains<Repair 2>.", () => {
    function setup(qualifies = true, extra = false) {
      const host = createMockUnit({
        hp: 7,
        traits: qualifies ? ["alphacide"] : ["zeon"],
        keywordEffects: extra ? [{ keyword: "Repair", value: 1 }] : [],
      });
      const friend = createMockUnit({ hp: 7, traits: ["alphacide"] });
      const engine = GundamTestEngine.create(
        {
          play: [
            { card: host, damage: 4 },
            { card: friend, damage: 4 },
          ],
          deck: 6,
          hand: [gd06AmateYuzurihaMachu081],
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        { deck: 6 },
      );
      const p = engine.asPlayer(PLAYER_ONE),
        id = p.getHand()[0]!;
      expectSuccess(p.assignPilot(gd06AmateYuzurihaMachu081, host));
      expect(p.getPilotId(host)).toBe(id);
      expect(p.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getDamage(host)).toBe(4);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      return { engine, p, host, friend };
    }
    it("removes exactly two damage from the host only", () => {
      const { p, host, friend } = setup();
      expect(p.getDamage(host)).toBe(2);
      expect(p.getDamage(friend)).toBe(4);
    });
    it("requires the host itself to have Alphacide", () => {
      const { p, host } = setup(false);
      expect(p.getDamage(host)).toBe(4);
    });
    it("adds to a printed Repair value", () => {
      const { p, host } = setup(true, true);
      expect(p.getDamage(host)).toBe(1);
    });
    it("skips the opposing End Phase and repeats on the next friendly turn", () => {
      const { engine, p, host } = setup();
      passTurnThroughPublicMoves(engine, PLAYER_TWO);
      expect(p.getDamage(host)).toBe(2);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      expect(p.getDamage(host)).toBe(0);
    });
  });
});
