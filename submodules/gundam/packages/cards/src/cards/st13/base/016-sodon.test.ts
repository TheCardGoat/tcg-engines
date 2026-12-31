import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockUnit,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
} from "@tcg/gundam-engine";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st13Sodon016 } from "./016-sodon.ts";

/** @behavioral-proof complete */
describe("Sodon (ST13-016)", () => {
  describePlayLimits(st13Sodon016, 2, 1);
  describeBaseShield(st13Sodon016);
  it("deploys one active AP2 HP2 Bit / Funnel after taking a Shield", () => {
    const p1 = GundamTestEngine.create({
      hand: [st13Sodon016],
      shieldArea: [createMockUnit()],
      resourceArea: activeResources(2),
    }).asPlayer(PLAYER_ONE);
    expectSuccess(p1.deployBase(st13Sodon016));
    const units = p1.getCardsInZone("battleArea");
    expect(units).toHaveLength(1);
    expect(p1.getVisibleCard(units[0]!)).toMatchObject({ effectiveAp: 2, effectiveHp: 2 });
    expect(p1.isExhausted(units[0]!)).toBe(false);
    expect(p1.getHand()).toHaveLength(1);
  });
});
