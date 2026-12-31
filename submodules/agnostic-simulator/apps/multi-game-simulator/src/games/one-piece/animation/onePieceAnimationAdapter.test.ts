import { describe, expect, test } from "vite-plus/test";
import type { EngineAnimation } from "@tcg/op-engine/practice-st01";
import { CARD_MOTION, cardMotionMs, compileAnimationPlan } from "@tcg/simulator-runtime/animation";

import { onePieceAnimationsToAnimationPlan } from "./onePieceAnimationAdapter.ts";

describe("One Piece AnimationPlanV2 adapter", () => {
  test("maps a draw into one viewer-safe transfer", () => {
    const draw = {
      id: "draw-1",
      duration: 500,
      data: {
        kind: "cardMove",
        cardId: "card-1",
        fromOwner: "south",
        fromZone: "deck",
        toOwner: "south",
        toZone: "hand",
      },
    } as EngineAnimation;
    expect(onePieceAnimationsToAnimationPlan([draw], "transition-1")).toMatchObject({
      id: "transition-1",
      version: 2,
      steps: [
        {
          type: "entityTransfer",
          durationMs: CARD_MOTION.transfer,
          sourceFace: "hidden",
          destinationFace: "public",
          audioCue: "card.draw",
        },
      ],
    });
  });

  test("paces consecutive draws with their sound and leaves unrelated events parallel", () => {
    const draws: EngineAnimation[] = Array.from({ length: 8 }, (_, index) => ({
      id: `draw-${index}`,
      type: "cardMove",
      duration: 420,
      data: {
        kind: "cardMove",
        cardId: `card-${index}`,
        fromOwner: "south",
        fromZone: "deck",
        toOwner: "south",
        toZone: "hand",
      },
    }));
    const plan = onePieceAnimationsToAnimationPlan(
      [
        ...draws,
        {
          id: "attack",
          type: "attack",
          duration: 520,
          data: { kind: "attack", attackerId: "a", targetId: "b" },
        },
      ],
      "draws",
    );
    if (!plan) throw new Error("Missing draw plan");
    for (const speed of ["fast", "normal", "slow", "off"] as const) {
      const { steps, audioCues } = compileAnimationPlan(plan, speed);
      expect(steps[0]?.durationMs).toBe(cardMotionMs("transfer", speed));
      expect(steps[1]?.startAtMs).toBe(cardMotionMs("stagger", speed));
      expect(steps[7]?.startAtMs).toBe(cardMotionMs("staggerCap", speed));
      expect(steps[8]).toMatchObject({ startAtMs: 0, durationMs: cardMotionMs("feedback", speed) });
      expect(audioCues[7]).toMatchObject({ cue: "card.draw", startAtMs: steps[7]?.startAtMs });
      expect(audioCues[8]).toMatchObject({ cue: "combat.start", startAtMs: 0 });
    }
  });

  test("rejects unsupported native records at the adapter boundary", () => {
    const unknown = {
      id: "unknown",
      duration: 100,
      data: { kind: "generic", name: "unknown", params: {} },
    } as EngineAnimation;
    expect(() => onePieceAnimationsToAnimationPlan([unknown], "transition-2")).toThrow(
      "Unsupported One Piece animation data",
    );
  });
});
