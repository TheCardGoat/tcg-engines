import {
  applyAction,
  createGame,
  type GameConfig,
  type RecordedAction,
} from "@tcg/riftbound-engine";
import { isDeepStrictEqual } from "node:util";
import type { BotMatchFrame } from "./bot-match";
import type { BotStepEvidence } from "./bot-review";

export interface AuditableBotTrace {
  schemaVersion: number;
  game: string;
  config: GameConfig;
  actions: RecordedAction[];
  frames: BotMatchFrame[];
  result: string | null;
  error: string | null;
  review: BotStepEvidence[];
}

/** Completed browser traces only. Native consistency is not independent rule correctness. */
export function auditBotTrace(trace: AuditableBotTrace) {
  const problems: string[] = [];
  if (trace.schemaVersion !== 2 || trace.game !== "riftbound")
    problems.push("Unsupported trace schema");
  if (trace.error) problems.push(`Match error: ${trace.error}`);
  if (trace.frames.length !== trace.actions.length + 1) problems.push("Frame count mismatch");
  let state = createGame(trace.config);
  const same = (a: unknown, b: unknown) => isDeepStrictEqual(JSON.parse(JSON.stringify(a)), b);
  if (!same(state, trace.frames[0]?.state)) problems.push("Opening state mismatch");
  for (const [i, entry] of trace.actions.entries()) {
    const result = applyAction(state, entry.player, entry.action);
    if (!result.ok) {
      problems.push(`Rejected action ${i + 1}: ${result.error}`);
      break;
    }
    state = result.state;
    if (!same(state, trace.frames[i + 1]?.state))
      problems.push(`Native replay mismatch at ${i + 1}`);
  }
  if (!state.winner || trace.result !== state.winner)
    problems.push("Completed result missing or mismatched");
  let covered = 0;
  let previousSettled = -Infinity;
  for (const row of trace.review) {
    const fail = (message: string) => problems.push(`Presentation ${row.revision}: ${message}`);
    const duration = row.decision?.durationMs ?? row.decisionDurationMs;
    if (duration !== undefined && (!Number.isFinite(duration) || duration < 0))
      fail("invalid decision duration");
    if (
      (row.fromRevision ?? row.revision - 1) !== covered ||
      row.revision <= covered ||
      row.revision > trace.actions.length
    )
      fail("coverage gap or duplicate");
    covered = row.revision;
    if (row.issue) fail(row.issue);
    if (!Number.isFinite(row.startedAt) || row.startedAt < previousSettled)
      fail("overlap or invalid start");
    if (
      row.settledAt === undefined ||
      !Number.isFinite(row.settledAt) ||
      row.settledAt < row.startedAt
    )
      fail("unfinished or invalid settlement");
    previousSettled = row.settledAt ?? Infinity;
    const starts = row.audio.filter((e) => e.label === "started");
    const cue = (event: (typeof starts)[number]) =>
      event.payload && typeof event.payload === "object"
        ? Reflect.get(event.payload, "cue")
        : undefined;
    for (const expected of row.expectedCues)
      if (!starts.some((e) => cue(e) === expected)) fail(`missing sound ${expected}`);
    for (const event of row.motion.filter((e) => e.phase === "started")) {
      if (
        !row.motion.some(
          (e) =>
            e.kind === event.kind &&
            e.id === event.id &&
            e.phase === "settled" &&
            e.at >= event.at &&
            e.at <= (row.settledAt ?? -Infinity),
        )
      )
        fail(`unfinished motion ${event.kind}:${event.id}`);
    }
    const resultCue = row.expectedCues.find((id) => id === "game.win" || id === "game.loss");
    if (resultCue) {
      const boardSettled = Math.max(
        row.startedAt,
        ...row.motion
          .filter((e) => e.kind !== "game-result" && e.phase === "settled")
          .map((e) => e.at),
      );
      const resultStart = row.motion.find(
        (e) => e.kind === "game-result" && e.phase === "started",
      )?.at;
      const soundStart = starts.find((e) => cue(e) === resultCue)?.at;
      if (resultStart === undefined || resultStart < boardSettled)
        fail("result precedes board settlement");
      if (soundStart === undefined || soundStart < boardSettled)
        fail("result sound precedes board settlement");
    }
  }
  if (covered !== trace.actions.length || !trace.review.length)
    problems.push("Presentation coverage incomplete");
  const times = trace.review
    .flatMap((row) => {
      const duration = row.decision?.durationMs ?? row.decisionDurationMs;
      return duration === undefined ? [] : [duration];
    })
    .sort((a, b) => a - b);
  return {
    actions: trace.actions.length,
    result: state.winner ?? null,
    problems,
    decisions: {
      samples: times.length,
      p95: times[Math.max(0, Math.ceil(times.length * 0.95) - 1)],
      max: times.at(-1),
    },
  };
}
