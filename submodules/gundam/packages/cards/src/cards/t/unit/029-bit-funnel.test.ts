import { describe, expect, it } from "vite-plus/test";
import { createMockPilot, expectFailure, GundamTestEngine, PLAYER_ONE } from "@tcg/gundam-engine";
import { tBitFunnel029 } from "./029-bit-funnel.ts";
/** @behavioral-proof complete */
describe("Bit / Funnel (T-029)", () => {
  it("refuses attacks and pairing even when active and present before this turn", () => {
    const pilot = createMockPilot({ level: 0, cost: 0 });
    const p1 = GundamTestEngine.create({
      play: [{ card: tBitFunnel029, isToken: true }],
      hand: [pilot],
    }).asPlayer(PLAYER_ONE);
    const token = p1.getCardsInZone("battleArea")[0]!;
    expect(p1.isExhausted(token)).toBe(false);
    expectFailure(p1.assignPilot(pilot, token), "UNIT_CANNOT_PAIR_PILOT");
    expectFailure(p1.enterBattle(token, "direct"), "CANNOT_ATTACK");
  });
});
