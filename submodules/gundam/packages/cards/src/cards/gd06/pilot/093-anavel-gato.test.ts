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
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06AnavelGato093 } from "./093-anavel-gato.ts";

/** @behavioral-proof complete */
describe("Anavel Gato (GD06-093)", () => {
  describePlayLimits(gd06AnavelGato093, 4, 1);
  describePilotBurst(gd06AnavelGato093);
  describe("【Attack】During this battle, when this Unit receives battle damage from an enemy Unit whose Lv. is equal to or lower than it, reduce it by 2.", () => {
    function pair(level: number, hostLevel = 5) {
      const host = createMockUnit({ ap: 1, hp: 7, level: hostLevel });
      const enemy = createMockUnit({
        level,
        ap: 3,
        hp: 9,
        keywordEffects: [{ keyword: "Blocker" }],
      });
      const game = GundamTestEngine.create(
        {
          hand: [gd06AnavelGato093],
          play: [host],
          resourceArea: activeResources(4),
          deck: 4,
        },
        { play: [{ card: enemy, exhausted: true }], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!,
        foe = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.assignPilot(gd06AnavelGato093, host));
      return { game, p, op, id, foe };
    }
    it.each([
      [4, 5, 1],
      [5, 5, 1],
      [6, 5, 3],
      [6, 6, 1],
    ])(
      "Q534 checks enemy Lv.%i against host Lv.%i before receiving %i damage",
      (level, hostLevel, amount) => {
        const { game, p, id, foe } = pair(level, hostLevel);
        resolveUnitBattle(game, PLAYER_ONE, id, foe);
        expect(p.getDamage(id)).toBe(amount);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        resolveUnitBattle(game, PLAYER_TWO, foe, id);
        expect(p.getDamage(id)).toBe(amount + 3);
      },
    );
  });
});
