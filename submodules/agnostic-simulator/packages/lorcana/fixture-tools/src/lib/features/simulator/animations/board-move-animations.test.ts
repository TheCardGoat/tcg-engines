import { expect, it } from "bun:test";
import { cardMotionMs, normalMotionScale } from "@tcg/simulator-runtime/animation";
import { boardMoveDurationMs } from "./board-move-animations";

for (const speed of ["fast", "normal", "slow", "off"] as const) {
  it(`uses shared board durations at ${speed} speed while retaining the action reading beat`, () => {
    expect(boardMoveDurationMs("draw", speed)).toBe(cardMotionMs("transfer", speed));
    expect(boardMoveDurationMs("ink-faceDown", speed)).toBe(cardMotionMs("transfer", speed));
    expect(boardMoveDurationMs("play-character", speed)).toBe(cardMotionMs("entrance", speed));
    expect(boardMoveDurationMs("move-to-location", speed)).toBe(cardMotionMs("reposition", speed));
    expect(boardMoveDurationMs("play-action-sing", speed)).toBe(
      Math.round(1200 * normalMotionScale(speed)),
    );
  });
}
