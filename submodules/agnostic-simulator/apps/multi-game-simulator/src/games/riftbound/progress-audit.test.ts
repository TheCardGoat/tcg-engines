import { expect, it } from "vitest";
import { createBotMatch } from "./bot-match";
import { auditMatchProgress } from "./progress-audit";

it("finds cycles without mutating frames or treating long turns as failures", () => {
  const state = createBotMatch(17).frames[0].state;
  const changed = { ...state, passes: state.passes + 1 };
  const later = structuredClone(state);
  later.events.push(...state.events);
  const frames = [state, changed, later];
  const before = structuredClone(frames);
  expect(auditMatchProgress(frames)).toEqual({
    frames: 3,
    repeats: [{ firstRevision: 0, revision: 2, period: 2 }],
    longestTurns: [{ turn: state.turn, actions: 2 }],
  });
  expect(frames).toEqual(before);
});

it("retains turn, RNG and allocation differences", () => {
  const state = createBotMatch(17).frames[0].state;
  expect(
    auditMatchProgress([
      state,
      { ...state, turn: state.turn + 1 },
      { ...state, rng: state.rng + 1 },
      { ...state, nextId: state.nextId + 1 },
    ]).repeats,
  ).toEqual([]);
});

it("handles empty traces", () => {
  expect(auditMatchProgress([])).toEqual({ frames: 0, repeats: [], longestTurns: [] });
});
