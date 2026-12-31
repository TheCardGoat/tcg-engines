import { validationDirectory, policyHash } from "./bot-evidence.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { replayGame } from "../src/replay.ts";
import { tournamentDecks } from "./tournament-decks.ts";

const directory = resolve(validationDirectory);
const read = (file: string) => JSON.parse(readFileSync(resolve(directory, file), "utf8"));
const hash = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
const manifest = read("manifest.json");
const status = read("status.json");
assert.equal(status.unchanged, true);
assert.equal(status.completed, manifest.jobs.length);
assert.equal(status.results.length, manifest.jobs.length);
assert(status.results.every((r: { code: number }) => r.code === 0));
assert.equal(
  new Set(status.results.map((r: { file: string }) => r.file)).size,
  manifest.jobs.length,
);
assert.equal(policyHash(), manifest.sourceHash);
assert.equal(
  hash(
    readFileSync(new URL(`./reference/bot-${manifest.controlVersion ?? "v2"}.ts`, import.meta.url)),
  ),
  manifest.controlSourceHash,
);
assert.equal(
  hash(readFileSync(new URL("./reference/bot-v1.ts", import.meta.url))),
  manifest.baselineSourceHash,
);
const identities = new Set<string>();
const runtimes = new Set<string>();
const sources = new Set<string>();
let games = 0;
for (const job of manifest.jobs) {
  const report = read(job.file);
  assert.equal(report.expectedGames, 2);
  assert.equal(report.games.length, 2);
  assert.equal(report.maxNodes, manifest.nodes);
  assert.equal(report.baselineNodes, manifest.baselineNodes);
  assert.equal(report.baselineSourceHash, manifest.baselineSourceHash);
  assert.equal(
    report.candidateSourceHash,
    job.version === (manifest.candidateVersion ?? "v3")
      ? manifest.sourceHash
      : manifest.controlSourceHash,
  );
  assert.equal(
    report.strategy.id,
    job.version === manifest.candidateVersion
      ? (manifest.candidatePolicyId ?? `expert-oracle-${job.version}`)
      : (manifest.controlPolicyId ?? `expert-oracle-${job.version}`),
  );
  runtimes.add(report.runtimeHash);
  sources.add(report.sourceHash);
  for (const game of report.games) {
    assert.equal(game.seed, job.seed);
    assert.equal(game.first, job.first);
    assert.equal(game.second, job.second);
    assert(["p1", "p2"].includes(game.expertSeat));
    const identity = `${job.version}/${job.seed}/${job.first}/${job.second}/${game.expertSeat}`;
    assert(!identities.has(identity), `Duplicate ${identity}`);
    identities.add(identity);
    assert.equal(game.error, null);
    assert.equal(game.replayMatches, true);
    assert(["p1", "p2"].includes(game.winner));
    const path = job.file.replace(
      /\.json$/,
      `-${game.seed}-${game.first}-${game.second}-${game.expertSeat}-replay.json.gz`,
    );
    const trace = JSON.parse(gunzipSync(readFileSync(resolve(directory, path))).toString());
    assert.deepEqual(trace.config, {
      players: [tournamentDecks[job.first], tournamentDecks[job.second]],
      seed: job.seed,
      firstPlayer: "p1",
    });
    assert.equal(trace.actions.length, game.actions);
    assert.equal(hash(JSON.stringify(trace.actions)), game.traceHash);
    const replay = replayGame(trace.config, trace.actions);
    // The archive is JSON: absent and undefined optional properties serialize identically.
    assert.equal(
      JSON.stringify(replay),
      JSON.stringify(trace.state),
      `Replay mismatch: ${identity}`,
    );
    assert.equal(replay.winner, game.winner);
    assert.deepEqual([replay.players.p1.points, replay.players.p2.points], game.points);
    games++;
  }
}
assert.equal(games, manifest.expectedGames);
assert.equal(runtimes.size, 1);
assert.equal(sources.size, 1);
const verification = {
  games,
  distinctIdentities: identities.size,
  exactArchivedReplays: games,
  sourceHash: manifest.sourceHash,
  controlSourceHash: manifest.controlSourceHash,
  baselineSourceHash: manifest.baselineSourceHash,
  runtimeHash: [...runtimes][0],
  passed: true,
};
writeFileSync(
  resolve(directory, "verification.json"),
  JSON.stringify(verification, null, 2) + "\n",
);
console.log(JSON.stringify(verification, null, 2));
