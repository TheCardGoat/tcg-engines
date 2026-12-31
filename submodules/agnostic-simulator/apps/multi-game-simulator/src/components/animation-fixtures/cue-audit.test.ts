import { expect, test } from "vite-plus/test";
import { compareCues, needsSyncReview, type CueTarget } from "./cue-audit";

const hit: CueTarget = { cue: "combat.hit", reference: "impact", at: 100 };

test("repeated hits retain their individual time offsets when a different cue overlaps", () => {
  const issues: string[] = [];
  const timings = compareCues(
    [hit, { ...hit, cue: "card.play", at: 130 }, { ...hit, at: 200 }],
    [
      { cue: "card.play", at: 80, clock: "output" },
      { cue: hit.cue, at: 149, clock: "output" },
      { cue: hit.cue, at: 250, clock: "render" },
    ],
    issues,
  );
  expect(issues).toEqual([]);
  expect(timings.map((t) => t.driftMs)).toEqual([49, -50, 50]);
  expect(timings.map(needsSyncReview)).toEqual([false, true, true]);
});

test("a callback alone cannot prove audio sync, and instant playback has no visual reference", () => {
  const timings = compareCues(
    [hit, { ...hit, at: null }],
    [
      { cue: hit.cue, at: 100, clock: "callback" },
      { cue: hit.cue, at: 120, clock: "output" },
    ],
    [],
  );
  expect(timings.map(needsSyncReview)).toEqual([true, false]);
  expect(timings[1]?.driftMs).toBeNull();
});

test("missing, silent and duplicate plays are failures, including starts while muted", () => {
  const issues: string[] = [];
  const start = { cue: hit.cue, at: 100, clock: "render" } as const;
  compareCues([hit], [], issues);
  compareCues([hit], [{ ...start, clock: "silent" }], issues);
  compareCues([hit], [start, start], issues);
  compareCues([], [start], issues);
  expect(issues).toEqual([
    "Missing sound combat.hit",
    "Silent recording combat.hit",
    "Unexpected sound combat.hit",
    "Unexpected sound combat.hit",
  ]);
});
