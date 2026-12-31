import { createGame, deckIssues } from "../src/setup.ts";
import { applyAction } from "../src/reducer.ts";
import { chooseRiftboundHostedCommand } from "../src/bot-hosted.ts";
import { tournamentDecks } from "../src/practice-decks.ts";
import type { ExpertOptions } from "../src/bot.ts";
import type { DeckList, GameState, PlayerId } from "../src/types.ts";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Hosted bot budget bench: per-decision CPU/wall cost and paired held-out
 * strength for the candidate hosted decision budgets. Code-only tool; run
 * outputs stay outside the repository (never committed).
 *
 *   MODE=cost CANDIDATE=nodes-512 OUT=/tmp/dir/cost-nodes-512.json node --experimental-transform-types tools/hosted-budget-bench.ts
 *   MODE=probe CANDIDATE=nodes-512 OPPONENT=nodes-512 SEEDS=42000,42001 OUT=/tmp/dir/probe.json node ...
 *   MODE=pair CANDIDATE=nodes-128 OPPONENT=nodes-512 GAMES=24 SHARD=0 SHARDS=2 OUT_DIR=/tmp/dir/pairs node ...
 *   MODE=aggregate OUT_DIR=/tmp/dir/pairs node ...
 *
 * Candidates are fixed before measurement; the held-out strength seeds are
 * never used to tune options. Each seed is played twice with the candidate
 * swapping seats, so every seed contributes one paired difference.
 */

const CANDIDATES: Readonly<Record<string, ExpertOptions>> = {
  "expert-fast": { reviewSafety: true },
  "nodes-128": { maxNodes: 128 },
  "nodes-256": { maxNodes: 256 },
  "nodes-512": { maxNodes: 512 },
  "nodes-1024": { maxNodes: 1024 },
  // The current unbounded default; measured as the strength ceiling.
  "expert-full": {},
};

/** Held-out decision seeds. Played in pairs: candidate on p1, then on p2. */
const HELD_OUT_SEED_BASE = 42000;
const DECK_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["budapest-ornn", "budapest-irelia"],
  ["budapest-master-yi", "budapest-lillia"],
];
const ACTION_CAP = 600;
const COST_SEEDS = [17, 119, 9001, 9002];
const COST_DECISIONS = 300;
const WARMUP_DECISIONS = 25;

const mode = process.env.MODE;
const candidate = process.env.CANDIDATE;
const opponent = process.env.OPPONENT;
const outDir = process.env.OUT_DIR;

function optionsFor(id: string | undefined): ExpertOptions {
  const options = id ? CANDIDATES[id] : undefined;
  if (!options)
    throw new Error(
      `Unknown candidate "${id ?? ""}"; known: ${Object.keys(CANDIDATES).join(", ")}`,
    );
  return options;
}

function integerEnv(name: string, fallback: number): number {
  const value = process.env[name] ? Number(process.env[name]) : fallback;
  if (!Number.isSafeInteger(value) || value < 1)
    throw new Error(`${name} must be a positive integer`);
  return value;
}

function percentile(sorted: readonly number[], fraction: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)]!;
}

function timed<T>(run: () => T): { value: T; cpuMs: number; wallMs: number } {
  const cpuStart = process.cpuUsage();
  const wallStart = performance.now();
  const value = run();
  const cpu = process.cpuUsage(cpuStart);
  return { value, cpuMs: (cpu.user + cpu.system) / 1000, wallMs: performance.now() - wallStart };
}

function deckPair(seedIndex: number): readonly [DeckList, DeckList] {
  const [left, right] = DECK_PAIRS[seedIndex % DECK_PAIRS.length]!;
  return [tournamentDecks[left]!, tournamentDecks[right]!];
}

for (const deck of Object.values(tournamentDecks)) {
  const issues = deckIssues(deck);
  if (issues.length) throw new Error(`Tournament deck invalid: ${issues.join("; ")}`);
}

function playDuel(
  config: { players: readonly [DeckList, DeckList]; seed: number },
  optionsFor: (player: PlayerId) => ExpertOptions,
): { winner: PlayerId | null; actions: number; capped: boolean } {
  let state: GameState = createGame({ ...config, firstPlayer: "p1" });
  let actions = 0;
  for (; actions < ACTION_CAP && !state.winner; actions += 1) {
    const player = state.prompt?.player ?? state.priority;
    // One decision = one chooseRiftboundHostedCommand call, the path hosted
    // dispatch runs: a rune-payment plan is committed atomically with the
    // play it funds, not re-searched after each rune.
    const decision = timed(() => chooseRiftboundHostedCommand(state, optionsFor(player)));
    if (!decision.value || decision.value.actions.length === 0) break;
    for (const action of decision.value.actions) {
      const result = applyAction(state, player, action);
      if (!result.ok) throw new Error(`Illegal decision at action ${actions}: ${result.error}`);
      state = result.state;
    }
  }
  return { winner: state.winner ?? null, actions, capped: !state.winner };
}

function runCost(id: string, out: string): void {
  const options = optionsFor(id);
  const cpu: number[] = [];
  const wall: number[] = [];
  let warmup = 0;
  let games = 0;
  for (const seed of COST_SEEDS) {
    if (cpu.length >= COST_DECISIONS) break;
    let state: GameState = createGame({
      players: deckPair(games),
      seed,
      firstPlayer: "p1",
    });
    games += 1;
    for (let actions = 0; actions < ACTION_CAP && !state.winner; actions += 1) {
      const player = state.prompt?.player ?? state.priority;
      // Same hosted decision unit as playDuel (see the note there).
      const sample = timed(() => chooseRiftboundHostedCommand(state, options));
      if (!sample.value || sample.value.actions.length === 0) break;
      for (const action of sample.value.actions) {
        const result = applyAction(state, player, action);
        if (!result.ok) throw new Error(`Illegal decision at action ${actions}: ${result.error}`);
        state = result.state;
      }
      if (warmup < WARMUP_DECISIONS) {
        warmup += 1;
        continue;
      }
      cpu.push(sample.cpuMs);
      wall.push(sample.wallMs);
      if (cpu.length >= COST_DECISIONS) break;
    }
  }
  cpu.sort((a, b) => a - b);
  wall.sort((a, b) => a - b);
  mkdirSync(resolve(out, ".."), { recursive: true });
  writeFileSync(
    out,
    `${JSON.stringify(
      {
        candidate: id,
        options,
        games,
        decisions: cpu.length,
        cpuP50: percentile(cpu, 0.5),
        cpuP95: percentile(cpu, 0.95),
        cpuMax: cpu.at(-1) ?? 0,
        cpuMean: cpu.reduce((sum, value) => sum + value, 0) / (cpu.length || 1),
        wallP50: percentile(wall, 0.5),
        wallP95: percentile(wall, 0.95),
        wallMax: wall.at(-1) ?? 0,
        wallMean: wall.reduce((sum, value) => sum + value, 0) / (wall.length || 1),
      },
      null,
      2,
    )}\n`,
  );
}

/** Full-game sizing probe: games, decisions and wall time per pairing. */
function runProbe(id: string, opponentId: string, seeds: readonly number[], out: string): void {
  const games = seeds.map((seed, index) => {
    const pair = deckPair(index);
    const started = performance.now();
    const game = playDuel(
      { players: pair, seed },
      (player) => CANDIDATES[player === "p1" ? id : opponentId]!,
    );
    const record = {
      candidate: id,
      opponent: opponentId,
      seed,
      deckPair: index % DECK_PAIRS.length,
      winner: game.winner,
      actions: game.actions,
      capped: game.capped,
      wallMs: Math.round(performance.now() - started),
    };
    process.stdout.write(`${JSON.stringify(record)}\n`);
    return record;
  });
  mkdirSync(resolve(out, ".."), { recursive: true });
  writeFileSync(out, `${JSON.stringify(games, null, 2)}\n`);
}

function runPair(
  id: string,
  opponentId: string,
  games: number,
  shard: number,
  shards: number,
): void {
  if (!outDir) throw new Error("OUT_DIR is required");
  if (games % 2) throw new Error("GAMES must be even so every seed is played in both seats");
  mkdirSync(outDir, { recursive: true });
  const out = resolve(outDir, `pair-${id}-vs-${opponentId}-shard${shard}.ndjson`);
  let lines: string[] = [];
  for (let gameIndex = shard; gameIndex < games; gameIndex += shards) {
    const seedIndex = Math.floor(gameIndex / 2);
    const seed = HELD_OUT_SEED_BASE + seedIndex;
    const candidateSeat: PlayerId = gameIndex % 2 === 0 ? "p1" : "p2";
    const pair = deckPair(seedIndex);
    const players: readonly [DeckList, DeckList] =
      candidateSeat === "p1" ? pair : [pair[1]!, pair[0]!];
    const record: Record<string, unknown> = {
      pairing: `${id}-vs-${opponentId}`,
      candidate: id,
      opponent: opponentId,
      gameIndex,
      seed,
      seedIndex,
      deckPair: seedIndex % DECK_PAIRS.length,
      candidateSeat,
    };
    try {
      const game = playDuel(
        { players, seed },
        (player) => CANDIDATES[player === candidateSeat ? id : opponentId]!,
      );
      record.winner = game.winner;
      record.actions = game.actions;
      record.capped = game.capped;
    } catch (failure) {
      record.error = String(failure);
    }
    lines.push(JSON.stringify(record));
    if (lines.length >= 5) {
      writeFileSync(out, `${lines.join("\n")}\n`, { flag: "a" });
      lines = [];
    }
  }
  if (lines.length) writeFileSync(out, `${lines.join("\n")}\n`, { flag: "a" });
}

function latencySummary(id: string, dir: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(readFileSync(resolve(dir, `cost-${id}.json`), "utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    return undefined;
  }
}

function wilson95(wins: number, games: number): { lo: number; hi: number } {
  // Wilson score interval; draws already entered `wins` as 0.5 each, so the
  // effective sample keeps the observed point estimate.
  if (!games) return { lo: 0, hi: 1 };
  const p = wins / games;
  const z = 1.96;
  const denominator = 1 + (z * z) / games;
  const center = (p + (z * z) / (2 * games)) / denominator;
  const half = (z / denominator) * Math.sqrt((p * (1 - p)) / games + (z * z) / (4 * games * games));
  return { lo: Math.max(0, center - half), hi: Math.min(1, center + half) };
}

function runAggregate(dir: string): void {
  const buckets = new Map<
    string,
    {
      candidate: string;
      opponent: string;
      wins: number;
      games: number;
      errors: number;
      actions: number;
      capped: number;
      seeds: number[];
      deckPairs: Set<number>;
      seatWins: Record<string, { wins: number; games: number }>;
    }
  >();
  for (const file of readdirSync(dir).filter((name) => name.startsWith("pair-"))) {
    for (const line of readFileSync(resolve(dir, file), "utf8").split("\n")) {
      if (!line.trim()) continue;
      const entry = JSON.parse(line) as {
        pairing: string;
        candidate: string;
        opponent: string;
        winner: PlayerId | null;
        candidateSeat: PlayerId;
        seed: number;
        deckPair: number;
        actions?: number;
        capped?: boolean;
        error?: string;
      };
      const bucket = buckets.get(entry.pairing) ?? {
        candidate: entry.candidate,
        opponent: entry.opponent,
        wins: 0,
        games: 0,
        errors: 0,
        actions: 0,
        capped: 0,
        seeds: [],
        deckPairs: new Set<number>(),
        seatWins: { p1: { wins: 0, games: 0 }, p2: { wins: 0, games: 0 } },
      };
      buckets.set(entry.pairing, bucket);
      bucket.seeds.push(entry.seed);
      bucket.deckPairs.add(entry.deckPair);
      const seat = bucket.seatWins[entry.candidateSeat]!;
      seat.games += 1;
      if (entry.error) {
        bucket.errors += 1;
        continue;
      }
      bucket.games += 1;
      bucket.actions += entry.actions ?? 0;
      if (entry.capped) bucket.capped += 1;
      if (entry.winner === entry.candidateSeat) {
        bucket.wins += 1;
        seat.wins += 1;
      } else if (entry.winner === null) bucket.wins += 0.5;
    }
  }
  const pairings = [...buckets.entries()].map(([pairing, bucket]) => {
    const p = bucket.wins / (bucket.games || 1);
    const wilson = wilson95(bucket.wins, bucket.games);
    return {
      pairing,
      candidate: bucket.candidate,
      opponent: bucket.opponent,
      games: bucket.games,
      errors: bucket.errors,
      capped: bucket.capped,
      wins: bucket.wins,
      winRate: p,
      // Candidate win rate interval; "not measurably below even" means the
      // interval includes 0.5 or the point estimate is at or above 0.5.
      wilsonLo95: wilson.lo,
      wilsonHi95: wilson.hi,
      seeds: `${Math.min(...bucket.seeds)}-${Math.max(...bucket.seeds)}`,
      distinctSeeds: new Set(bucket.seeds).size,
      deckPairs: [...bucket.deckPairs].sort((a, b) => a - b),
      meanActions: bucket.actions / (bucket.games || 1),
      bySeat: Object.fromEntries(
        Object.entries(bucket.seatWins).map(([seat, { wins, games }]) => [
          seat,
          { games, winRate: wins / (games || 1) },
        ]),
      ),
      candidateLatency: latencySummary(bucket.candidate, dir),
      opponentLatency: latencySummary(bucket.opponent, dir),
    };
  });
  process.stdout.write(`${JSON.stringify({ pairings }, null, 2)}\n`);
}

if (mode === "cost") runCost(candidate!, process.env.OUT!);
else if (mode === "probe")
  runProbe(
    candidate!,
    opponent ?? candidate!,
    (process.env.SEEDS ?? `${HELD_OUT_SEED_BASE},${HELD_OUT_SEED_BASE + 1}`)
      .split(",")
      .map((value) => Number(value.trim())),
    process.env.OUT!,
  );
else if (mode === "pair")
  runPair(
    candidate!,
    opponent!,
    integerEnv("GAMES", 24),
    integerEnv("SHARD", 1) - 1,
    integerEnv("SHARDS", 1),
  );
else if (mode === "aggregate") runAggregate(outDir!);
else throw new Error("Set MODE=cost | probe | pair | aggregate");
