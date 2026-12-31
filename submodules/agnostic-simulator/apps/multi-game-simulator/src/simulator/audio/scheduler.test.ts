import { describe, expect, test } from "vite-plus/test";
import type { CompiledAudioCue } from "@tcg/simulator-runtime/animation";
import { collectScheduledSimulatorAudioCues } from "@tcg/simulator-presentation/audio/scheduler";

describe("collectScheduledSimulatorAudioCues", () => {
  test("returns cue timing from animation steps", () => {
    const seen = new Set<string>();

    expect(
      collectScheduledSimulatorAudioCues(
        [
          scheduledStep("draw", "card.draw", 150),
          scheduledStep("phase", "phase.change", 0),
          scheduledStep("steal", "resource.steal", 420),
        ],
        seen,
      ),
    ).toEqual([
      { cue: "card.draw", delayMs: 150 },
      { cue: "phase.change", delayMs: 0 },
      { cue: "resource.steal", delayMs: 420 },
    ]);
  });

  test("compensates output latency only within the automatic landing window", () => {
    const landing = { ...scheduledStep("landing", "card.play", 325), maxOutputLeadMs: 33 };
    const steps = [
      landing,
      { ...landing, stepId: "late-mount", startAtMs: 5 },
      scheduledStep("authored", "card.play", 325),
      scheduledStep("draw", "card.draw", 120),
    ];
    const delays = (latencyMs: number) =>
      collectScheduledSimulatorAudioCues(steps, new Set(), latencyMs).map((cue) => cue.delayMs);
    expect(delays(0)).toEqual([325, 5, 325, 120]);
    expect(delays(22)).toEqual([303, 0, 325, 120]);
    expect(delays(200)).toEqual([292, 0, 325, 120]);
  });

  test("dedupes repeated scheduled steps", () => {
    const seen = new Set<string>();
    const steps = [scheduledStep("draw", "card.draw", 150)];

    expect(collectScheduledSimulatorAudioCues(steps, seen)).toEqual([
      { cue: "card.draw", delayMs: 150 },
    ]);
    expect(collectScheduledSimulatorAudioCues(steps, seen)).toEqual([]);
  });

  test("does not dedupe reused step ids across plans", () => {
    const seen = new Set<string>();

    expect(
      collectScheduledSimulatorAudioCues(
        [
          scheduledStep("draw", "card.draw", 0, "plan-a"),
          scheduledStep("draw", "card.draw", 0, "plan-b"),
        ],
        seen,
      ),
    ).toHaveLength(2);
  });
});

function scheduledStep(
  stepId: string,
  cue: CompiledAudioCue["cue"],
  startAtMs: number,
  planId = "plan",
): CompiledAudioCue {
  return {
    planId,
    stepId,
    cue,
    startAtMs,
  };
}
