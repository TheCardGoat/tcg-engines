import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06HarryOrd097 } from "./097-harry-ord.ts";

/** @behavioral-proof complete */
describe("Harry Ord (GD06-097)", () => {
  describePlayLimits(gd06HarryOrd097, 5, 1);
  describePilotBurst(gd06HarryOrd097);

  // The ready effect has no target choice. Only the paired Unit can receive it.
  describe("【Once per Turn】When this Unit activates<Blocker>, set it as active.", () => {
    function setup() {
      const host = createMockUnit({ ap: 1, hp: 8, keywordEffects: [{ keyword: "Blocker" }] });
      const other = createMockUnit({ ap: 1, hp: 8, keywordEffects: [{ keyword: "Blocker" }] });
      const first = createMockUnit({ ap: 1, hp: 8 }),
        second = createMockUnit({ ap: 1, hp: 8 });
      const engine = GundamTestEngine.create(
        { play: [host, other], hand: [gd06HarryOrd097], deck: 6, resourceArea: activeResources(5) },
        { play: [first, second], deck: 6 },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      const id = p1.getHand()[0]!;
      expectSuccess(p1.assignPilot(gd06HarryOrd097, host));
      expect(p1.getPilotId(host)).toBe(id);
      expect(p1.getCardZone(gd06HarryOrd097)).toBe(`battleArea:${PLAYER_ONE}`);
      passTurnThroughPublicMoves(engine, PLAYER_ONE);
      expectSuccess(p2.enterBattle(first, "direct"));
      return { host, other, second, p1, p2 };
    }
    it("readies the host immediately and leaves it defending", () => {
      const { host, p1, p2 } = setup();
      expectSuccess(p1.declareBlock(host));
      expect(p1.isExhausted(host)).toBe(false);
      expectSuccess(p1.passBattleAction());
      expectSuccess(p2.passBattleAction());
      expect(p1.getDamage(host)).toBe(1);
    });
    it("can block a second attacker but stays rested after that activation", () => {
      const { host, second, p1, p2 } = setup();
      expectSuccess(p1.declareBlock(host));
      expectSuccess(p1.passBattleAction());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p2.enterBattle(second, "direct"));
      expectSuccess(p1.declareBlock(host));
      expect(p1.isExhausted(host)).toBe(true);
    });
    it("does not ready a different blocker or spend the host's trigger", () => {
      const { host, other, second, p1, p2 } = setup();
      expectSuccess(p1.declareBlock(other));
      expect(p1.isExhausted(other)).toBe(true);
      expectSuccess(p1.passBattleAction());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p2.enterBattle(second, "direct"));
      expectSuccess(p1.declareBlock(host));
      expect(p1.isExhausted(host)).toBe(false);
    });
  });
});
