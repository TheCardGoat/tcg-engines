import { describe, expect, test } from "vite-plus/test";
import {
  asCardInstanceId,
  asPlayerId,
  buildAnimationScript,
  type GameEvent,
} from "@tcg/cyberpunk-engine";
import { cyberpunkAnimationPlan } from "@tcg/cyberpunk-server-adapter/animation";
import { AnimationPlanV2Schema } from "@tcg/protocol";
import { CARD_MOTION, cardMotionMs, compileAnimationPlan } from "@tcg/simulator-runtime/animation";
import {
  cyberpunkAnimationScriptToAnimationPlans,
  projectCyberpunkAuthoritativeAnimationPlan,
} from "./sharedEvents";
import { addCyberpunkContactCues } from "./three-card-transfer-plan";

const playerId = asPlayerId("p1");
const cardId = asCardInstanceId("unit");

function playback(events: GameEvent[], viewerSeatId = "p1") {
  const script = buildAnimationScript(events);
  const [practice] = cyberpunkAnimationScriptToAnimationPlans(script, { viewerSeatId, events });
  const server = cyberpunkAnimationPlan("cyberpunk:transition", script, events);
  if (!practice || !server) throw new Error("Missing animation plan");
  const projected = projectCyberpunkAuthoritativeAnimationPlan(server, viewerSeatId);
  expect(practice).toEqual(projected);
  return AnimationPlanV2Schema.parse(addCyberpunkContactCues(practice));
}

describe("Cyberpunk playback from game events", () => {
  test.each(["p1", "p2"])("keeps every card in a deal readable for viewer %s", (viewer) => {
    const plan = playback(
      [
        { type: "cardSold", cardId, playerId },
        { type: "cardMoved", cardId, playerId, fromZone: "hand", toZone: "trash" },
        { type: "cardsDrawn", playerId, count: 3, cardIds: ["a", "b", "c"].map(asCardInstanceId) },
      ],
      viewer,
    );
    const compiled = compileAnimationPlan(plan, "normal", false, CARD_MOTION.settle);
    const travel = cardMotionMs("transfer", "normal");
    const stagger = cardMotionMs("stagger", "normal");
    const starts = [0, travel, travel + stagger, travel + 2 * stagger];
    expect(compiled.steps.map((entry) => entry.startAtMs)).toEqual(starts);
    expect(compiled.steps.every((entry) => entry.durationMs === travel)).toBe(true);
    expect(compiled.audioCues.map((cue) => cue.startAtMs)).toEqual(starts);
    expect(compiled.steps[1]?.step).toMatchObject({
      sourceFace: "hidden",
      destinationFace: viewer === "p1" ? "public" : "hidden",
    });
    expect(compiled.reflowDurationMs).toBe(cardMotionMs("settle", "normal"));
  });

  test("anchors unit landing and the following effect to the same entry duration", () => {
    const plan = playback([
      { type: "cardMoved", cardId, playerId, fromZone: "hand", toZone: "field" },
      { type: "eddiesGained", playerId, amount: 2 },
    ]);
    const compiled = compileAnimationPlan(plan);
    expect(compiled.steps.map(({ step }) => step.type)).toEqual([
      "entityTransfer",
      "hold",
      "valueDelta",
    ]);
    const entry = cardMotionMs("entrance", "normal");
    expect(compiled.steps[0]?.durationMs).toBe(entry);
    expect(compiled.steps[2]).toMatchObject({
      startAtMs: entry,
      durationMs: cardMotionMs("feedback", "normal"),
    });
    expect(compiled.audioCues.map((cue) => cue.cue)).toEqual([
      "card.move",
      "card.play",
      "resource.gain",
    ]);
    expect(compileAnimationPlan(plan, "off").interactionBlockingDurationMs).toBe(0);
    expect(compileAnimationPlan(plan, "normal", true).interactionBlockingDurationMs).toBe(0);
  });

  test("plays payment in parallel and waits for the full Legend flip before its draw", () => {
    const plan = playback([
      { type: "cardSpent", playerId, cardId: asCardInstanceId("payment") },
      { type: "legendCalled", playerId, cardId },
      { type: "cardsDrawn", playerId, count: 1, cardIds: [asCardInstanceId("draw")] },
    ]);
    const { steps } = compileAnimationPlan(plan);
    expect(steps[0]).toMatchObject({ startAtMs: 0, durationMs: cardMotionMs("tap", "normal") });
    expect(steps[1]).toMatchObject({ startAtMs: 0, durationMs: cardMotionMs("flip", "normal") });
    expect(steps[2]?.startAtMs).toBe(steps[1]?.endAtMs);
  });

  test("preserves the full staged retrieval and each public reveal before the next step", () => {
    const plan = playback([
      { type: "cardMoved", cardId, playerId, fromZone: "trash", toZone: "hand" },
      {
        type: "cardsRevealed",
        audience: "public",
        playerId,
        ownerId: playerId,
        fromZone: "deck",
        cardIds: ["a", "b"].map(asCardInstanceId),
      },
    ]);
    const { steps } = compileAnimationPlan(plan);
    expect(steps[0]?.durationMs).toBe(1_400);
    expect(steps[1]?.startAtMs).toBe(steps[0]?.endAtMs);
    expect(steps[1]?.durationMs).toBe(cardMotionMs("feedback", "normal"));
    expect(steps[2]?.startAtMs).toBe(steps[1]?.endAtMs);
  });
});
