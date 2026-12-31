import {
  AnimationPlanV2Schema,
  type AnimationPlanV2,
  type EntityTransferStepV2,
} from "@tcg/protocol";
import { CARD_MOTION, compileAnimationPlan } from "@tcg/simulator-runtime/animation";
import { describe, expect, it } from "vitest";

import {
  addCyberpunkContactCues,
  cyberpunkEntityHandoffAtMs,
  isStagedTrashRetrieval,
} from "./three-card-transfer-plan";

const unitStep: EntityTransferStepV2 = {
  id: "card",
  type: "entityTransfer",
  entity: { kind: "entity", id: "card-1" },
  from: { kind: "zone", id: "p-hand" },
  to: { kind: "zone", id: "p-field" },
  sourceFace: "public",
  destinationFace: "public",
  durationMs: CARD_MOTION.entrance,
};
const plan: AnimationPlanV2 = {
  id: "cyberpunk-motion",
  version: 2,
  steps: [unitStep],
};

describe("Cyberpunk transfer presentation", () => {
  it("only stages face-up trash retrievals at the display spot", () => {
    const retrieval: EntityTransferStepV2 = {
      ...unitStep,
      from: { kind: "zone", id: "p-trash" },
      to: { kind: "zone", id: "p-hand" },
    };
    expect(isStagedTrashRetrieval(retrieval)).toBe(true);
    expect(isStagedTrashRetrieval({ ...retrieval, sourceFace: "hidden" })).toBe(false);
  });

  it("adds contact for hand attachment without treating other zone moves as plays", () => {
    const enhanced = addCyberpunkContactCues({
      ...plan,
      steps: [
        { ...unitStep, to: { kind: "entity", id: "host" }, audioCue: "card.move" },
        { ...unitStep, id: "sale", to: { kind: "zone", id: "p-eddieArea" }, audioCue: "card.move" },
      ],
    });
    expect(compileAnimationPlan(enhanced).audioCues.map(({ cue }) => cue)).toEqual([
      "card.move",
      "card.play",
      "card.move",
    ]);
  });

  it.each(["card.move", "card.play"] as const)(
    "schedules %s plays at the rendered field handoff for each speed",
    (audioCue) => {
      const withAudio: AnimationPlanV2 = {
        ...plan,
        steps: [{ ...unitStep, startAtMs: 100, audioCue }],
      };
      const enhanced = addCyberpunkContactCues(withAudio);
      expect(AnimationPlanV2Schema.safeParse(enhanced).success).toBe(true);
      for (const speed of ["fast", "normal", "slow", "off"] as const) {
        const compiled = compileAnimationPlan(enhanced, speed);
        expect(compiled.primaryDurationMs).toBe(
          compileAnimationPlan(withAudio, speed).primaryDurationMs,
        );
        const transfer = compiled.steps[0]!;
        expect(compiled.audioCues[0]).toMatchObject({
          cue: "card.move",
          startAtMs: transfer.startAtMs,
        });
        expect(compiled.audioCues[1]).toMatchObject({ cue: "card.play" });
        expect(
          Math.abs(compiled.audioCues[1]!.startAtMs - cyberpunkEntityHandoffAtMs(transfer)),
        ).toBeLessThanOrEqual(1);
      }
      expect(compileAnimationPlan(enhanced, "normal", true).audioCues[1]?.startAtMs).toBe(0);
    },
  );

  it("leaves scripted combat and long public reveals intact", () => {
    const scripted: AnimationPlanV2 = {
      ...plan,
      steps: [
        {
          ...unitStep,
          durationMs: 2000,
          reveal: { kind: "card", cardId: "card-1", audience: { kind: "all" } },
        },
        {
          id: "fight",
          type: "combat",
          startAtMs: 2000,
          source: { kind: "entity", id: "attacker" },
          target: { kind: "entity", id: "defender" },
          durationMs: 1600,
        },
      ],
    };
    expect(addCyberpunkContactCues(scripted)).toEqual(scripted);
  });
});
