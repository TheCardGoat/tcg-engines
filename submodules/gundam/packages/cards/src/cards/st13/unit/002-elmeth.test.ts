import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockPilot,
  expectFailure,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st13Elmeth002 } from "./002-elmeth.ts";

/** @behavioral-proof complete */
describe("Elmeth (ST13-002)", () => {
  describePlayLimits(st13Elmeth002, 4, 3);
  it("deploys a Bit / Funnel that cannot pair or attack even on a later turn", () => {
    const pilot = createMockPilot({ cost: 0, level: 0 });
    const engine = GundamTestEngine.create(
      { hand: [st13Elmeth002, pilot], resourceArea: activeResources(4), deck: 4 },
      { deck: 4 },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    expectSuccess(p1.deployUnit(st13Elmeth002));
    const units = p1.getCardsInZone("battleArea");
    expect(units).toHaveLength(2);
    const token = units[1]!;
    expect(p1.getVisibleCard(token)).toMatchObject({ effectiveAp: 2, effectiveHp: 2 });
    expectFailure(p1.assignPilot(pilot, token), "UNIT_CANNOT_PAIR_PILOT");
    passTurnThroughPublicMoves(engine, PLAYER_ONE);
    passTurnThroughPublicMoves(engine, PLAYER_TWO);
    expect(p1.isExhausted(token)).toBe(false);
    expectFailure(p1.enterBattle(token, "direct"), "CANNOT_ATTACK");
    expectSuccess(p1.enterBattle(units[0]!, "direct"));
  });
});
