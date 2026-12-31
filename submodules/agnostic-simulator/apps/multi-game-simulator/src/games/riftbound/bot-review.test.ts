import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BotReviewRecorder } from "./bot-review";
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
it("waits for real motion completion and a quiet window before allowing another step", () => {
  const review = new BotReviewRecorder(vi.fn(), Date.now);
  review.begin(1);
  vi.advanceTimersByTime(150);
  review.motion({ id: "card:1", kind: "card-transfer", phase: "started", at: 150 });
  vi.advanceTimersByTime(600);
  expect(review.busy).toBe(true);
  expect(() => review.begin(2)).toThrow("Wait");
  review.motion({ id: "card:1", kind: "card-transfer", phase: "settled", at: 750 });
  vi.advanceTimersByTime(249);
  expect(review.busy).toBe(true);
  vi.advanceTimersByTime(1);
  expect(review.busy).toBe(false);
  expect(review.steps[0]!.motion).toHaveLength(2);
  expect(review.steps[0]!.reviewed).toBe(false);
});
it("records suppressed and started audio without claiming the request proves playback", () => {
  const review = new BotReviewRecorder(vi.fn());
  review.begin(1);
  review.audio({ label: "suppressed", payload: { cue: "card.draw", reason: "muted" }, at: 1 });
  review.audio({ label: "started", payload: { cue: "card.move", contextState: "running" }, at: 2 });
  vi.advanceTimersByTime(250);
  expect(review.steps[0]!.audio.map((event) => event.label)).toEqual(["suppressed", "started"]);
  review.annotate(1, "Sound requires review", true);
  expect(review.steps[0]!.reviewed).toBe(true);
  review.suspend();
  review.audio({ label: "played", payload: { cue: "card.draw" }, at: 3 });
  expect(review.steps[0]!.audio).toHaveLength(2);
});
it("flags stuck motion rather than treating the timeout as success", () => {
  const review = new BotReviewRecorder(vi.fn());
  review.begin(1);
  review.motion({ id: "card:1", kind: "board-pose", phase: "started", at: 1 });
  vi.advanceTimersByTime(8000);
  expect(review.busy).toBe(false);
  expect(review.steps[0]!.issue).toContain("did not settle");
  expect(review.steps[0]!.reviewed).toBe(false);
  review.reset();
  expect(review.steps).toHaveLength(0);
});
it("waits for expected audio outcomes, including a delayed playback start", () => {
  const review = new BotReviewRecorder(vi.fn());
  review.begin(1, ["card.draw"]);
  vi.advanceTimersByTime(500);
  expect(review.busy).toBe(true);
  review.audio({ label: "played", payload: { cue: "card.draw" }, at: 500 });
  vi.advanceTimersByTime(500);
  expect(review.busy).toBe(true);
  review.audio({ label: "started", payload: { cue: "card.draw" }, at: 1000 });
  vi.advanceTimersByTime(250);
  expect(review.busy).toBe(false);
});

it("keeps an animation failure instead of reporting a later clean settlement", () => {
  const review = new BotReviewRecorder(vi.fn());
  review.begin(1, ["combat.hit"]);
  review.motion({ id: "impact:1", kind: "combat-impact", phase: "started", at: 1 });
  review.fail("Damage animation failed");
  review.motion({ id: "impact:1", kind: "combat-impact", phase: "settled", at: 2 });
  vi.advanceTimersByTime(9000);
  expect(review.busy).toBe(false);
  expect(review.steps[0]!.issue).toBe("Damage animation failed");
});

it("defers the result until impact, departures and board audio settle", () => {
  const review = new BotReviewRecorder(vi.fn(), Date.now);
  const result = vi.fn(() => {
    review.motion({ id: "result", kind: "game-result", phase: "started", at: Date.now() });
    review.audio({ label: "started", payload: { cue: "game.win" }, at: Date.now() });
  });
  review.begin(1, ["combat.hit", "card.destroy", "game.win"], undefined, {
    cues: ["game.win"],
    start: result,
  });
  review.motion({ id: "impact:1", kind: "combat-impact", phase: "started", at: 0 });
  review.audio({ label: "started", payload: { cue: "combat.hit" }, at: 0 });
  vi.advanceTimersByTime(1900);
  expect(result).not.toHaveBeenCalled();
  review.motion({ id: "impact:1", kind: "combat-impact", phase: "settled", at: 1900 });
  review.motion({ id: "card:1", kind: "card-transfer", phase: "started", at: 1900 });
  review.audio({ label: "started", payload: { cue: "card.destroy" }, at: 1900 });
  vi.advanceTimersByTime(400);
  expect(result).not.toHaveBeenCalled();
  review.motion({ id: "card:1", kind: "card-transfer", phase: "settled", at: 2300 });
  vi.advanceTimersByTime(249);
  expect(result).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(result).toHaveBeenCalledOnce();
  expect(review.busy).toBe(true);
  review.motion({ id: "result", kind: "game-result", phase: "settled", at: 2850 });
  vi.advanceTimersByTime(250);
  expect(review.busy).toBe(false);
  expect(review.steps[0]!.issue).toBeUndefined();
});

it("cancels a deferred result when the match is reset", () => {
  const review = new BotReviewRecorder(vi.fn());
  const result = vi.fn();
  review.begin(1, ["game.win"], undefined, { cues: ["game.win"], start: result });
  review.reset();
  vi.advanceTimersByTime(9000);
  expect(result).not.toHaveBeenCalled();
  expect(review.steps).toHaveLength(0);
});

it("retains the eight-second visible budget across repeated background intervals", () => {
  const review = new BotReviewRecorder(vi.fn(), Date.now);
  review.begin(1);
  review.motion({ id: "flight", kind: "card-transfer", phase: "started", at: 0 });
  vi.advanceTimersByTime(3000);
  review.setVisible(false);
  vi.advanceTimersByTime(30000);
  expect(review.busy).toBe(true);
  review.setVisible(true);
  vi.advanceTimersByTime(2000);
  review.setVisible(false);
  vi.advanceTimersByTime(30000);
  review.setVisible(true);
  vi.advanceTimersByTime(2999);
  expect(review.busy).toBe(true);
  vi.advanceTimersByTime(1);
  expect(review.steps[0]?.issue).toContain("8 seconds");
  expect(review.busy).toBe(false);
});

it("does not release a deferred victory while hidden", () => {
  const start = vi.fn();
  const review = new BotReviewRecorder(vi.fn(), Date.now);
  review.setVisible(false);
  review.begin(1, [], undefined, { cues: [], start });
  vi.advanceTimersByTime(30000);
  expect(start).not.toHaveBeenCalled();
  expect(review.busy).toBe(true);
  review.setVisible(true);
  vi.advanceTimersByTime(250);
  expect(start).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(250);
  expect(review.busy).toBe(false);
  expect(review.steps[0]?.issue).toBeUndefined();
});
