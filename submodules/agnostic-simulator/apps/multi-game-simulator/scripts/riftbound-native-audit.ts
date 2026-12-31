/** Run from this package: bun scripts/riftbound-native-audit.ts OUTPUT_DIR [MATCH_COUNT].
 * Native engine evidence only: no browser presentation or tactical-optimality claim.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { cpus, platform, arch } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { applyAction, createGame } from "@tcg/riftbound-engine";
import {
  advanceBotMatch,
  advanceBotPayment,
  createBotMatch,
  exportBotMatch,
  BOT_MATCH_ACTION_LIMIT,
} from "../src/games/riftbound/bot-match";
import { resolvePracticeDecks } from "../src/games/riftbound/practice-decks";
import { createReviewBot, REVIEW_POLICY } from "../src/games/riftbound/review-decision";

const output = process.argv[2];
const count = Number(process.argv[3] ?? 6);
if (!output || !Number.isSafeInteger(count) || count < 1 || count > 60)
  throw new Error("Provide output directory and match count 1..60");
mkdirSync(output, { recursive: true });
const pairs = [
  ["demo", "gorica-akali"],
  ["gorica-akali", "demo"],
  ["demo", "ekpilot-master-yi"],
  ["ekpilot-master-yi", "demo"],
  ["gorica-akali", "ekpilot-master-yi"],
  ["ekpilot-master-yi", "gorica-akali"],
] as const;
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const diff = execFileSync(
  "git",
  [
    "diff",
    "HEAD",
    "--",
    "src/games/riftbound",
    "../../../riftbound/packages/engine",
    "../../../riftbound/packages/cards",
  ],
  { maxBuffer: 64 * 1024 * 1024 },
);
const provenance = {
  revision,
  trackedDiffSha256: createHash("sha256").update(diff).digest("hex"),
  policy: REVIEW_POLICY,
  runtime: process.version,
  runtimeVersions: process.versions,
  platform: platform(),
  arch: arch(),
  cpu: cpus()[0]?.model,
  startedAt: new Date().toISOString(),
};
writeFileSync(join(output, "run.json"), JSON.stringify(provenance, null, 2), { flag: "wx" });
writeFileSync(join(output, "tracked-source.patch"), diff);
for (let n = 0; n < count; n++) {
  const decks = pairs[n % pairs.length];
  const seed = 353 + n * 18;
  const stem = join(output, `match-${n + 1}-${seed}`);
  let match = createBotMatch(seed, resolvePracticeDecks(decks), REVIEW_POLICY);
  const decide = createReviewBot({ groupPayments: true });
  const times: number[] = [];
  let error: string | null = null;
  try {
    while (!match.session.state.winner && match.cursor < BOT_MATCH_ACTION_LIMIT) {
      const result = decide(match.session.state);
      times.push(result.decision.durationMs);
      appendFileSync(
        `${stem}.decisions.jsonl`,
        JSON.stringify({ revision: match.cursor, ...result }) + "\n",
      );
      match = result.actions
        ? advanceBotPayment(match, result.actions, match.cursor)
        : advanceBotMatch(match, result.action, match.cursor);
    }
    if (!match.session.state.winner) throw new Error("Action limit reached without completion");
    let replay = createGame(match.session.config);
    for (const [i, entry] of match.session.actions.entries()) {
      const result = applyAction(replay, entry.player, entry.action);
      if (!result.ok) throw new Error(`Replay rejected action ${i + 1}: ${result.error}`);
      replay = result.state;
      if (!isDeepStrictEqual(replay, match.frames[i + 1].state))
        throw new Error(`Replay mismatch at ${i + 1}`);
    }
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
    process.exitCode = 1;
  }
  writeFileSync(`${stem}.trace.json`, exportBotMatch(match, error));
  times.sort((a, b) => a - b);
  const summary = {
    seed,
    decks,
    actions: match.cursor,
    result: match.session.state.winner ?? null,
    error,
    decisions: times.length,
    p95Ms: times[Math.max(0, Math.ceil(times.length * 0.95) - 1)],
    maxMs: times.at(-1),
    nativeReplayPassed: error === null,
  };
  appendFileSync(join(output, "summary.jsonl"), JSON.stringify(summary) + "\n");
  console.log(JSON.stringify(summary));
}
