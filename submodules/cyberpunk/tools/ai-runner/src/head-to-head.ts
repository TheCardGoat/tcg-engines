/**
 * Strategy head-to-head over the authored deck pool (CardQuest).
 *
 * `--deck-round-robin` ranks decks with one strategy on both seats, so it
 * cannot compare two bots. This runner does: for every deck pairing
 * (mirrors included), every match seed plays strategy A on deck X vs
 * strategy B on deck Y and the swapped assignment, each in both seats, all
 * on the same seed string. Deck, seat and shuffle luck cancel out; only the
 * bot differs. Both strategies are bound to their seat's deck profile.
 *
 * Usage (from tools/ai-runner):
 *   bun src/head-to-head.ts --a heuristic --b greedy --seeds 2 --seed h2h \
 *     [--workers 12] [--report-json <path>]
 */
import { runAutoMatch, type AutoMatchResult, type DeckList } from "@tcg/cyberpunk-engine";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  createAuthoredBotLabDecks,
  createStructuredCatalog,
  deckListFromGenerated,
  type GeneratedDeck,
} from "./legal-decks.ts";
import { lookupStrategy } from "./runner.ts";
import { bindStrategyToDeck } from "./bind-deck-strategy.ts";
import { assertFairStrategies } from "./fair-play.ts";
import { createTestPlayers } from "./test-catalog.ts";

export interface HeadToHeadOptions {
  strategyA: string;
  strategyB: string;
  seeds: number;
  seed: string;
  maxSteps?: number;
}

export interface HeadToHeadSummary {
  options: HeadToHeadOptions;
  games: number;
  aWins: number;
  bWins: number;
  draws: number;
  /** A's win rate with a 95% normal-approximation interval. */
  aWinRate: number;
  aWinRate95: [number, number];
  aWinsBySeat: { p1: number; p2: number; p1Games: number; p2Games: number };
  reasonCounts: Record<string, number>;
  hardFailures: Array<{
    seed: string;
    reason: string;
    aDeck: string;
    bDeck: string;
    aSeat: string;
  }>;
  byDeck: Record<string, { games: number; aWins: number }>;
  averageTurnCount: number;
  elapsedMs: number;
}

interface Task {
  aDeck: number;
  bDeck: number;
  match: number;
}

const HARD = new Set(["stuck", "illegal", "repeatedState"]);

export function headToHeadTasks(deckCount: number, seeds: number): Task[] {
  const tasks: Task[] = [];
  for (let x = 0; x < deckCount; x++) {
    for (let y = x; y < deckCount; y++) {
      for (let match = 0; match < seeds; match++) {
        tasks.push({ aDeck: x, bDeck: y, match });
        // Mirror pairings are already covered by the seat swap.
        if (x !== y) tasks.push({ aDeck: y, bDeck: x, match });
      }
    }
  }
  return tasks;
}

function emptySummary(options: HeadToHeadOptions): HeadToHeadSummary {
  return {
    options,
    games: 0,
    aWins: 0,
    bWins: 0,
    draws: 0,
    aWinRate: 0,
    aWinRate95: [0, 0],
    aWinsBySeat: { p1: 0, p2: 0, p1Games: 0, p2Games: 0 },
    reasonCounts: {},
    hardFailures: [],
    byDeck: {},
    averageTurnCount: 0,
    elapsedMs: 0,
  };
}

export function runHeadToHeadTasks(
  options: HeadToHeadOptions,
  tasks: readonly Task[],
  decks: readonly GeneratedDeck[] = createAuthoredBotLabDecks(),
): HeadToHeadSummary {
  const started = Date.now();
  const a = lookupStrategy(options.strategyA);
  const b = lookupStrategy(options.strategyB);
  const catalog = createStructuredCatalog();
  const summary = emptySummary(options);
  let turns = 0;
  for (const task of tasks) {
    const deckA = decks[task.aDeck]!;
    const deckB = decks[task.bDeck]!;
    // Same seed string for both seat orders and both deck assignments of a
    // pairing, so the shuffles match and only the pilot differs.
    const [lo, hi] = [deckA.id, deckB.id].sort();
    const seed = `${options.seed}/${lo}-vs-${hi}/match-${task.match}`;
    for (const aSeat of ["p1", "p2"] as const) {
      const aBound = bindStrategyToDeck(a, deckA);
      const bBound = bindStrategyToDeck(b, deckB);
      const decksBySeat: [DeckList, DeckList] =
        aSeat === "p1"
          ? [deckListFromGenerated(deckA, "p1"), deckListFromGenerated(deckB, "p2")]
          : [deckListFromGenerated(deckB, "p1"), deckListFromGenerated(deckA, "p2")];
      const result: AutoMatchResult = runAutoMatch({
        players: createTestPlayers(),
        decks: decksBySeat,
        strategies: aSeat === "p1" ? [aBound, bBound] : [bBound, aBound],
        catalog,
        seed,
        maxSteps: options.maxSteps,
      });
      summary.games += 1;
      turns += result.turnCount;
      summary.reasonCounts[result.reason] = (summary.reasonCounts[result.reason] ?? 0) + 1;
      const illegal = result.log.some((entry) => entry.result.kind === "illegal");
      if (HARD.has(result.reason) || illegal) {
        summary.hardFailures.push({
          seed,
          reason: illegal ? "illegal" : result.reason,
          aDeck: deckA.id,
          bDeck: deckB.id,
          aSeat,
        });
      }
      const deckStat = (summary.byDeck[deckA.id] ??= { games: 0, aWins: 0 });
      deckStat.games += 1;
      if (aSeat === "p1") summary.aWinsBySeat.p1Games += 1;
      else summary.aWinsBySeat.p2Games += 1;
      if (!result.winnerId) summary.draws += 1;
      else if (result.winnerId === aSeat) {
        summary.aWins += 1;
        deckStat.aWins += 1;
        summary.aWinsBySeat[aSeat] += 1;
      } else summary.bWins += 1;
    }
  }
  summary.averageTurnCount = summary.games ? turns / summary.games : 0;
  summary.elapsedMs = Date.now() - started;
  return finish(summary);
}

function finish(summary: HeadToHeadSummary): HeadToHeadSummary {
  const n = summary.games;
  // Draws count as half a win for the rate.
  const p = n ? (summary.aWins + summary.draws / 2) / n : 0;
  const half = n ? 1.96 * Math.sqrt((p * (1 - p)) / n) : 0;
  summary.aWinRate = p;
  summary.aWinRate95 = [Math.max(0, p - half), Math.min(1, p + half)];
  return summary;
}

export function mergeSummaries(
  options: HeadToHeadOptions,
  parts: readonly HeadToHeadSummary[],
): HeadToHeadSummary {
  const out = emptySummary(options);
  let turns = 0;
  for (const part of parts) {
    out.games += part.games;
    out.aWins += part.aWins;
    out.bWins += part.bWins;
    out.draws += part.draws;
    turns += part.averageTurnCount * part.games;
    out.elapsedMs = Math.max(out.elapsedMs, part.elapsedMs);
    for (const key of ["p1", "p2", "p1Games", "p2Games"] as const) {
      out.aWinsBySeat[key] += part.aWinsBySeat[key];
    }
    for (const [reason, count] of Object.entries(part.reasonCounts)) {
      out.reasonCounts[reason] = (out.reasonCounts[reason] ?? 0) + count;
    }
    out.hardFailures.push(...part.hardFailures);
    for (const [deck, stat] of Object.entries(part.byDeck)) {
      const target = (out.byDeck[deck] ??= { games: 0, aWins: 0 });
      target.games += stat.games;
      target.aWins += stat.aWins;
    }
  }
  out.averageTurnCount = out.games ? turns / out.games : 0;
  return finish(out);
}

export async function runHeadToHead(
  options: HeadToHeadOptions,
  workers = 1,
): Promise<HeadToHeadSummary> {
  const decks = createAuthoredBotLabDecks();
  const tasks = headToHeadTasks(decks.length, options.seeds);
  if (workers <= 1) return runHeadToHeadTasks(options, tasks, decks);
  const chunks: Task[][] = Array.from({ length: workers }, () => []);
  tasks.forEach((task, i) => chunks[i % workers]!.push(task));
  const started = Date.now();
  const parts = await Promise.all(
    chunks
      .filter((chunk) => chunk.length > 0)
      .map(
        (chunk) =>
          new Promise<HeadToHeadSummary>((resolve, reject) => {
            const worker = new Worker(fileURLToPath(import.meta.url), {
              workerData: { options, tasks: chunk },
            });
            worker.on("message", resolve);
            worker.on("error", reject);
            worker.on("exit", (code) => {
              if (code !== 0) reject(new Error(`head-to-head worker exited with ${code}`));
            });
          }),
      ),
  );
  const merged = mergeSummaries(options, parts);
  merged.elapsedMs = Date.now() - started;
  return merged;
}

function parseArgs(argv: string[]) {
  const opts: HeadToHeadOptions = {
    strategyA: "heuristic",
    strategyB: "greedy",
    seeds: 2,
    seed: "h2h",
  };
  let workers = 1;
  let reportJson: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const next = argv[i + 1];
    const take = () => {
      if (next === undefined) throw new Error(`${flag} needs a value`);
      i++;
      return next;
    };
    if (flag === "--a") opts.strategyA = take();
    else if (flag === "--b") opts.strategyB = take();
    else if (flag === "--seeds") opts.seeds = Number(take());
    else if (flag === "--seed") opts.seed = take();
    else if (flag === "--max-steps") opts.maxSteps = Number(take());
    else if (flag === "--workers") workers = Number(take());
    else if (flag === "--report-json") reportJson = take();
    else throw new Error(`Unknown flag ${flag}`);
  }
  return { opts, workers, reportJson };
}

function printSummary(s: HeadToHeadSummary): void {
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const { strategyA: a, strategyB: b } = s.options;
  console.log(`${a} vs ${b}: ${s.games} games, ${s.options.seeds} seed(s) per pairing`);
  console.log(
    `  ${a} won ${s.aWins}, ${b} won ${s.bWins}, draws ${s.draws} -> ${a} ${pct(s.aWinRate)} ` +
      `(95% ${pct(s.aWinRate95[0])}..${pct(s.aWinRate95[1])})`,
  );
  console.log(
    `  ${a} as p1 ${s.aWinsBySeat.p1}/${s.aWinsBySeat.p1Games}, as p2 ${s.aWinsBySeat.p2}/${s.aWinsBySeat.p2Games}`,
  );
  console.log(
    `  reasons ${JSON.stringify(s.reasonCounts)}  avg turns ${s.averageTurnCount.toFixed(1)}`,
  );
  console.log(
    `  hard failures ${s.hardFailures.length}  elapsed ${(s.elapsedMs / 1000).toFixed(1)}s`,
  );
  const decks = Object.entries(s.byDeck).sort(
    (x, y) => y[1].aWins / y[1].games - x[1].aWins / x[1].games,
  );
  for (const [deck, stat] of decks) {
    console.log(`    ${pct(stat.aWins / stat.games).padStart(6)}  ${a} piloting ${deck}`);
  }
}

if (!isMainThread && workerData?.tasks) {
  const { options, tasks } = workerData as { options: HeadToHeadOptions; tasks: Task[] };
  parentPort!.postMessage(runHeadToHeadTasks(options, tasks));
} else if (isMainThread && import.meta.main) {
  const { opts, workers, reportJson } = parseArgs(process.argv.slice(2));
  assertFairStrategies([opts.strategyA, opts.strategyB], false);
  const summary = await runHeadToHead(opts, workers);
  printSummary(summary);
  if (reportJson) {
    writeFileSync(
      reportJson,
      JSON.stringify({ fairPlay: true, learnMode: false, ...summary }, null, 2),
    );
  }
  if (summary.hardFailures.length > 0) process.exitCode = 2;
}
