import type { AnimationPlanV2 } from "@tcg/protocol/animations";
import { describe, expect, it } from "vitest";

import {
  CARD_MOTION,
  CARD_TRANSFER_LANDING_PROGRESS,
  cardMotionMs,
  cardStaggerMs,
  compileAnimationPlan,
  normalMotionScale,
} from "./compile-plan";

const entity = { kind: "entity", id: "card-1" } as const;
const zone = { kind: "zone", id: "p1:field", ownerId: "p1" } as const;

describe("compileAnimationPlan", () => {
  it.each(["off", "fast", "normal", "slow"] as const)(
    "preserves individual flights, spacing and contact cues at %s speed",
    (speed) => {
      const transfer = {
        type: "entityTransfer",
        id: "card",
        entity,
        from: zone,
        to: { ...zone, id: "p1:discard" },
        sourceFace: "public",
        destinationFace: "public",
        audioCue: "card.discard",
        audioOffsetMs: CARD_MOTION.transfer * 0.9,
      } as const;
      const plan: AnimationPlanV2 = {
        id: "move",
        version: 2,
        steps: [transfer, { ...transfer, id: "next", startAtMs: CARD_MOTION.transfer }],
      };
      const compiled = compileAnimationPlan(plan, speed, false, CARD_MOTION.settle);
      const flight = cardMotionMs("transfer", speed);
      expect(flight).toBe(Math.round(392 * normalMotionScale(speed)));
      expect(compiled.primaryDurationMs).toBe(2 * flight);
      expect(compiled.reflowDurationMs).toBe(cardMotionMs("settle", speed));
      expect(compiled.audioCues.map((cue) => cue.startAtMs)).toEqual([
        Math.round(flight * 0.9),
        flight + Math.round(flight * 0.9),
      ]);
      expect(compileAnimationPlan(plan, speed, true).primaryDurationMs).toBe(0);
    },
  );

  it("lands play sounds on contact and honors explicit offsets and quiet motion", () => {
    const play = {
      type: "entityTransfer",
      id: "card",
      entity,
      from: zone,
      to: { ...zone, id: "p1:field" },
      sourceFace: "public",
      destinationFace: "public",
      audioCue: "card.play",
    } as const;
    const plan: AnimationPlanV2 = {
      id: "play",
      version: 2,
      steps: [
        play,
        { ...play, id: "under", destinationPresentation: "underlay" },
        { ...play, id: "launch", audioOffsetMs: 0 },
        { ...play, id: "custom", audioOffsetMs: 120, startAtMs: 100 },
      ],
    };
    const compiled = compileAnimationPlan(plan);
    expect(compiled.audioCues.map((cue) => cue.startAtMs)).toEqual([325, 392, 0, 154]);
    expect(compiled.audioCues.map((cue) => cue.maxOutputLeadMs)).toEqual([
      33,
      undefined,
      undefined,
      undefined,
    ]);
    for (const speed of ["fast", "normal", "slow"] as const) {
      const timeline = compileAnimationPlan(plan, speed);
      const flight = timeline.steps[0]!.durationMs * CARD_TRANSFER_LANDING_PROGRESS;
      const cue = timeline.audioCues[0]!;
      const t = cue.startAtMs / flight;
      // The sound targets the last 2% of the smoothstep path, before full rest.
      expect(t * t * (3 - 2 * t)).toBeGreaterThanOrEqual(0.98);
      expect(t).toBeLessThan(1);
      expect(flight - cue.startAtMs).toBeLessThanOrEqual(40.5);
      expect(cue.maxOutputLeadMs).toBeLessThanOrEqual(
        Math.round(timeline.steps[0]!.durationMs * 0.1),
      );
    }
    const instant = compileAnimationPlan(plan, "off");
    expect(instant.audioCues.every((cue) => !cue.startAtMs && !cue.maxOutputLeadMs)).toBe(true);
    expect(
      compileAnimationPlan(plan, "normal", true).audioCues.map((cue) => cue.startAtMs),
    ).toEqual([0, 0, 0, 0]);
    expect(cardStaggerMs(1, "normal")).toBe(70);
    expect(cardStaggerMs(12, "normal")).toBe(350);
    expect(cardStaggerMs(12, "off")).toBe(0);
  });

  it("uses one canonical timing table for every semantic step", () => {
    const compiled = compileAnimationPlan({
      id: "all-steps",
      version: 2,
      steps: [
        {
          id: "transfer",
          type: "entityTransfer",
          entity,
          from: zone,
          to: { ...zone, id: "p1:trash" },
          sourceFace: "public",
          destinationFace: "public",
        },
        { id: "emphasize", type: "emphasize", at: entity, style: "pulse" },
        {
          id: "state",
          type: "entityStateChange",
          entity,
          at: entity,
          change: "orientation",
          sourceFace: "public",
          destinationFace: "public",
          fromRotationDeg: 0,
          toRotationDeg: 90,
        },
        {
          id: "flip",
          type: "entityStateChange",
          entity,
          at: entity,
          change: "face",
          sourceFace: "hidden",
          destinationFace: "public",
        },
        { id: "effect", type: "effect", source: entity, targets: [entity], label: "Trigger" },
        { id: "combat", type: "combat", source: entity, target: entity, reason: "declared" },
        { id: "value", type: "valueDelta", subject: entity, delta: 1 },
        { id: "phase", type: "phaseChange", from: "start", to: "main", variant: "phase" },
        { id: "random", type: "randomization", at: zone, kind: "shuffle" },
        {
          id: "comparison",
          type: "comparison",
          title: "REVEAL",
          participants: [
            { entity, label: "One", valueLabel: "7", tone: "winner" },
            {
              entity: { kind: "entity", id: "card-2" },
              label: "Two",
              valueLabel: "4",
              tone: "loser",
            },
          ],
          resultLabel: "ONE WINS",
        },
        { id: "result", type: "gameResult", outcome: "draw", reasonLabel: "timeout" },
        { id: "hold", type: "hold", durationMs: 100 },
      ],
    } satisfies AnimationPlanV2);

    // Expectations are at the default "normal" speed (0.7× of the base table).
    expect(
      Object.fromEntries(compiled.steps.map((step) => [step.step.id, step.durationMs])),
    ).toEqual({
      transfer: 392,
      emphasize: 560,
      state: 200,
      flip: 500,
      effect: 560,
      combat: 560,
      value: 560,
      phase: 560,
      random: 560,
      comparison: 560,
      result: 840,
      hold: 70,
    });
    expect(compiled.primaryDurationMs).toBe(840);
    expect(compiled.interactionBlockingDurationMs).toBe(840);
    expect(compiled.reflowDurationMs).toBe(168);
  });

  it("keeps phase and turn feedback visible without extending the command lock", () => {
    const compiled = compileAnimationPlan({
      id: "turn-with-draw",
      version: 2,
      steps: [
        {
          id: "draw",
          type: "entityTransfer",
          entity,
          from: { ...zone, id: "p1:deck" },
          to: { ...zone, id: "p1:hand" },
          sourceFace: "hidden",
          destinationFace: "hidden",
          durationMs: 440,
        },
        {
          id: "turn",
          type: "phaseChange",
          from: "Turn 1",
          to: "Turn 2",
          variant: "turn",
          durationMs: 1_600,
        },
      ],
    });

    expect(compiled.primaryDurationMs).toBe(1_120);
    expect(compiled.interactionBlockingDurationMs).toBe(308);
  });

  it("does not lock commands for phase-only feedback", () => {
    const compiled = compileAnimationPlan({
      id: "phase-only",
      version: 2,
      steps: [
        {
          id: "phase",
          type: "phaseChange",
          from: "start",
          to: "main",
          variant: "phase",
          durationMs: 4_000,
        },
      ],
    });

    expect(compiled.primaryDurationMs).toBe(2_800);
    expect(compiled.interactionBlockingDurationMs).toBe(0);
  });

  it("scales semantic timing and only reserves reflow for transfers", () => {
    const plan = {
      id: "non-spatial",
      version: 2,
      steps: [{ id: "shuffle", type: "randomization", at: zone, kind: "shuffle" }],
    } satisfies AnimationPlanV2;

    expect(compileAnimationPlan(plan, "fast")).toMatchObject({
      primaryDurationMs: 280,
      interactionBlockingDurationMs: 280,
      reflowDurationMs: 0,
    });
    expect(compileAnimationPlan(plan, "normal")).toMatchObject({
      primaryDurationMs: 560,
      interactionBlockingDurationMs: 560,
      reflowDurationMs: 0,
    });
    expect(compileAnimationPlan(plan, "slow")).toMatchObject({
      primaryDurationMs: 880,
      interactionBlockingDurationMs: 880,
      reflowDurationMs: 0,
    });
    expect(compileAnimationPlan(plan, "off")).toMatchObject({
      primaryDurationMs: 0,
      interactionBlockingDurationMs: 0,
      reflowDurationMs: 0,
    });
  });
});
