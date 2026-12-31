import { expect, it } from "vitest";
import { advanceBotMatch, createBotMatch, exportBotMatch } from "./bot-match";
import { auditBotTrace, type AuditableBotTrace } from "./trace-audit";

function completed(): AuditableBotTrace {
  const match = advanceBotMatch(createBotMatch(17), { type: "concede" }, 0);
  return JSON.parse(
    exportBotMatch(match, null, [
      {
        revision: 1,
        startedAt: 0,
        settledAt: 10,
        expectedCues: [],
        motion: [],
        audio: [],
        note: "",
        reviewed: false,
      },
    ]),
  );
}

it("replays a completed native match", () => {
  expect(auditBotTrace(completed()).problems).toEqual([]);
});
it("rejects missing final coverage and unfinished presentation", () => {
  const trace = completed();
  trace.review = [];
  expect(auditBotTrace(trace).problems).toContain("Presentation coverage incomplete");
  trace.review = completed().review;
  delete trace.review[0].settledAt;
  expect(auditBotTrace(trace).problems).toContain(
    "Presentation 1: unfinished or invalid settlement",
  );
});
it("detects a corrupt replay, incomplete result and missing sound", () => {
  const trace = completed();
  trace.frames[1].state.turn += 1;
  trace.result = null;
  trace.review[0].expectedCues = ["card.play"];
  expect(auditBotTrace(trace).problems).toEqual(
    expect.arrayContaining([
      "Native replay mismatch at 1",
      "Completed result missing or mismatched",
      "Presentation 1: missing sound card.play",
    ]),
  );
});
it("rejects duplicated coverage and motion settled after the presentation", () => {
  const trace = completed();
  trace.review[0].motion = [
    { id: "x", kind: "card-transfer", phase: "started", at: 1 },
    { id: "x", kind: "card-transfer", phase: "settled", at: 11 },
  ];
  trace.review.push({ ...trace.review[0], startedAt: 5 });
  expect(auditBotTrace(trace).problems).toEqual(
    expect.arrayContaining([
      "Presentation 1: unfinished motion card-transfer:x",
      "Presentation 1: coverage gap or duplicate",
      "Presentation 1: overlap or invalid start",
    ]),
  );
});

it("reports measured computation separately from presentation duration", () => {
  const trace = completed();
  trace.review[0].decisionDurationMs = 125;
  expect(auditBotTrace(trace).decisions).toEqual({ samples: 1, p95: 125, max: 125 });
  delete trace.review[0].decisionDurationMs;
  expect(auditBotTrace(trace).decisions.samples).toBe(0);
});

it.each([-1, NaN, Infinity])("rejects invalid decision timing %s", (duration) => {
  const trace = completed();
  trace.review[0].decisionDurationMs = duration;
  expect(auditBotTrace(trace).problems).toContain("Presentation 1: invalid decision duration");
});

it("rejects a changed recorded action", () => {
  const trace = completed();
  trace.actions[0].action = { type: "pass" };
  expect(auditBotTrace(trace).problems.length).toBeGreaterThan(0);
});

it("rejects a changed acting player", () => {
  const trace = completed();
  trace.actions[0].player = trace.actions[0].player === "p1" ? "p2" : "p1";
  expect(auditBotTrace(trace).problems).toEqual(
    expect.arrayContaining([
      "Native replay mismatch at 1",
      "Completed result missing or mismatched",
    ]),
  );
});

it("rejects a changed opening state", () => {
  const trace = completed();
  trace.frames[0].state.turn += 1;
  expect(auditBotTrace(trace).problems).toContain("Opening state mismatch");
});

it.each(["missing", "extra"])("rejects a %s recorded frame", (kind) => {
  const trace = completed();
  if (kind === "missing") trace.frames.pop();
  else trace.frames.push(structuredClone(trace.frames[1]));
  expect(auditBotTrace(trace).problems).toContain("Frame count mismatch");
});
