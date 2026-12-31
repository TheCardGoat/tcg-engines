import { describe, expect, it } from "vite-plus/test";
import { createMockUnit, GundamTestEngine, PLAYER_ONE, PLAYER_TWO } from "@tcg/gundam-engine";
import { expectSuppressionAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14TheO001 } from "./001-the-o.ts";

/** @behavioral-proof complete */
describe("The-O (ST14-001)", () => {
  describePlayLimits(st14TheO001, 9, 8);
  it("<Suppression> damages both top Shields simultaneously", () => {
    expectSuppressionAbility(st14TheO001);
  });

  it("keeps all tied lowest rested enemies rested, ignoring lower active Units", () => {
    const engine = GundamTestEngine.create(
      { play: [st14TheO001] },
      {
        play: [
          createMockUnit({ level: 1 }),
          { card: createMockUnit({ level: 2 }), exhausted: true },
          { card: createMockUnit({ level: 2 }), exhausted: true },
          { card: createMockUnit({ level: 3 }), exhausted: true },
        ],
      },
    );
    const p2 = engine.asPlayer(PLAYER_TWO);
    const units = p2.getCardsInZone("battleArea");
    passTurnThroughPublicMoves(engine, PLAYER_ONE);
    expect(units.map((id) => p2.isExhausted(id))).toEqual([false, true, true, false]);
  });

  it("does not prevent its own player's lowest rested Unit from becoming active", () => {
    const engine = GundamTestEngine.create(
      {
        play: [st14TheO001, { card: createMockUnit({ level: 1 }), exhausted: true }],
        deck: [createMockUnit(), createMockUnit()],
      },
      { deck: [createMockUnit(), createMockUnit()] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const ally = p1.getCardsInZone("battleArea")[1]!;
    passTurnThroughPublicMoves(engine, PLAYER_ONE);
    passTurnThroughPublicMoves(engine, PLAYER_TWO);
    expect(p1.isExhausted(ally)).toBe(false);
  });
});
