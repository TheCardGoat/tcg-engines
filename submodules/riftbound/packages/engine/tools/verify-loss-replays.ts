import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import type { createRiftboundExpert } from "../src/bot.ts";
import { applyAction } from "../src/reducer.ts";
import type { RecordedAction } from "../src/replay.ts";
import { createGame } from "../src/setup.ts";
import type { GameConfig, PlayerId } from "../src/types.ts";
import { postBanProfile } from "./post-ban-profile.ts";
import { replayEnding } from "./replay-ending.ts";

type RecordedGame = {
  config: GameConfig;
  seat?: PlayerId;
  candidateOptions?: ReturnType<typeof postBanProfile>;
  profile?: "quick" | "review";
  history: RecordedAction[];
  winner: PlayerId;
  points: number[];
  ending?: ReturnType<typeof replayEnding>;
  traceHash: string;
  actions: number;
};

type ExpertFactory = typeof createRiftboundExpert;
const policyPath = process.env.POST_BAN_VERIFY_POLICY;
const factory: ExpertFactory | undefined = policyPath
  ? (await import(pathToFileURL(resolve(policyPath)).href)).createRiftboundExpert
  : undefined;
if (policyPath && typeof factory !== "function")
  throw new Error("The verification policy must export createRiftboundExpert");

function verify(game: RecordedGame, pilotFactory?: ExpertFactory) {
  if (pilotFactory) {
    assert.ok(game.seat === "p1" || game.seat === "p2");
    assert.ok(game.profile === "quick" || game.profile === "review");
  }
  const limits = game.candidateOptions ?? (game.profile && postBanProfile(game.profile));
  const pilot = limits && pilotFactory?.(limits);
  assert.equal(game.history.length, game.actions);
  const digest = createHash("sha256").update(JSON.stringify(game.history)).digest("hex");
  assert.equal(digest, game.traceHash);
  let state = createGame(game.config);
  let previous = state;
  for (const { player, action } of game.history) {
    assert.equal(player, state.prompt?.player ?? state.priority);
    assert.ok(!state.winner);
    if (pilot && limits && player === game.seat) {
      const decision = pilot(state);
      assert.ok(decision.nodes <= limits.maxNodes);
      assert.equal(
        JSON.stringify(decision.action),
        JSON.stringify(action),
        `Pilot diverged on seed ${game.config.seed} in ${game.seat}`,
      );
    }
    const next = applyAction(state, player, action);
    if (!next.ok) throw new Error(next.error);
    previous = state;
    state = next.state;
  }
  assert.equal(state.winner, game.winner);
  assert.deepEqual([state.players.p1.points, state.players.p2.points], game.points);
  const ending = replayEnding(previous, state);
  if (game.ending) {
    const replayedFields = Object.fromEntries(
      Object.entries(ending).filter(([, value]) => value !== undefined),
    );
    assert.deepEqual(game.ending, replayedFields, "Recorded ending differs from the native game");
  }
  return ending;
}

const [archive, turningPoints] = process.argv.slice(2);
if (!archive)
  throw new Error("Usage: verify-loss-replays.ts ARCHIVE.ndjson.gz [TURNING-POINTS.json]");
const games = new Map<string, RecordedGame>();
for (const line of gunzipSync(readFileSync(archive)).toString().trim().split("\n")) {
  const game: RecordedGame = JSON.parse(line);
  const ending = verify(game, factory);
  games.set(game.traceHash, game);
  console.log(JSON.stringify({ traceHash: game.traceHash, ending }));
}
if (turningPoints) {
  type Branch = {
    originalHash: string;
    prefixLength: number;
    continuation: RecordedAction[];
    candidateHash: string;
    candidateActions: number;
    candidateWinner: PlayerId;
    candidatePoints: number[];
  };
  const study: { cases: Branch[]; otherLines?: Branch[] } = JSON.parse(
    readFileSync(turningPoints, "utf8"),
  );
  for (const branch of [...study.cases, ...(study.otherLines ?? [])]) {
    const original = games.get(branch.originalHash);
    assert.ok(original, `Missing original game ${branch.originalHash}`);
    const ending = verify({
      config: original.config,
      history: original.history.slice(0, branch.prefixLength).concat(branch.continuation),
      traceHash: branch.candidateHash,
      actions: branch.prefixLength + branch.candidateActions,
      winner: branch.candidateWinner,
      points: branch.candidatePoints,
    });
    console.log(JSON.stringify({ branch: branch.candidateHash, ending }));
  }
}
