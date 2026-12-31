import { describe, expect, it } from "bun:test";
import { advanceReserveClocks, createReserveClocks, remainingReserveMs } from "./reserve-clock";

describe("reserve clocks", () => {
  it("charges only the remaining player after a simultaneous choice is confirmed", () => {
    const opening = createReserveClocks(["a", "b"], ["a", "b"], 60_000, 1_000);
    const firstReady = advanceReserveClocks(opening, ["b"], 6_000, "a");
    const bothReady = advanceReserveClocks(firstReady, [], 13_000, "b");
    expect(bothReady.a).toMatchObject({
      reserveMsRemaining: 60_000,
      totalConsumedMs: 0,
      movesMade: 1,
      isOnClock: false,
    });
    expect(bothReady.b).toMatchObject({
      reserveMsRemaining: 53_000,
      totalConsumedMs: 7_000,
      movesMade: 1,
      isOnClock: false,
    });
  });

  it("retains setup consumption when a single-player decision starts", () => {
    const opening = createReserveClocks(["a", "b"], ["a", "b"], 60_000, 0);
    const choice = advanceReserveClocks(opening, ["a"], 10_000);
    const restored = JSON.parse(JSON.stringify(choice));
    const mulligan = advanceReserveClocks(restored, ["b"], 14_000, "a");
    expect(remainingReserveMs(mulligan.a!, 20_000)).toBe(56_000);
    expect(remainingReserveMs(mulligan.b!, 20_000)).toBe(54_000);
  });

  it("does not refund time when the wall clock moves backwards", () => {
    const opening = createReserveClocks(["a"], ["a"], 1_000, 500);
    const moved = advanceReserveClocks(opening, ["a"], 400);
    expect(moved.a!.lastUpdatedAtMs).toBe(500);
    expect(remainingReserveMs(moved.a!, 600)).toBe(900);
  });

  it("retains negative reserves so expiry and grace use the actual overrun", () => {
    const opening = createReserveClocks(["a"], ["a"], 1_000, 0);
    expect(remainingReserveMs(opening.a!, 1_250)).toBe(-250);
    const stopped = advanceReserveClocks(opening, [], 1_250);
    expect(stopped.a!.totalConsumedMs).toBe(1_250);
    expect(remainingReserveMs(stopped.a!, 2_000)).toBe(-250);
  });
});
