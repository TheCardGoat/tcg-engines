import { isMainThread, parentPort, Worker } from "node:worker_threads";
import {
  createTacticalStrategy,
  greedyStrategy,
  runAutoMatch,
  tacticalStrategy,
} from "@tcg/cyberpunk-engine";
import type { AIStrategy } from "@tcg/cyberpunk-engine";
import { bindStrategyToDeck } from "./bind-deck-strategy.ts";
import { traumaOverwatchPilotVariants } from "./trauma-overwatch-pilot.ts";
import { panamRiverPilots } from "./panam-river-pilot.ts";
import {
  createStructuredCatalog,
  deckListFromGenerated,
  type GeneratedDeck,
} from "./legal-decks.ts";
import { createTestPlayers } from "./test-catalog.ts";

export interface Candidate extends GeneratedDeck {
  /** Freeze the pilot's profile when comparing a deck and its mutations. */
  pilotId: string;
}
export type Pilot = "greedy" | "tactical-lite" | "tactical";
export type Outcome = "win" | "loss" | "invalid";
export interface GamePair {
  first: Outcome;
  second: Outcome;
  failures: string[];
}
export interface Trial {
  candidate: Candidate;
  rival: Candidate;
  seed: string;
  start: number;
  pairs: number;
  pilot: Pilot;
}
export interface Cell {
  candidate: string;
  rival: string;
  results: GamePair[];
}
const catalog = createStructuredCatalog();
const pilots: Record<Pilot, AIStrategy> = {
  greedy: greedyStrategy,
  "tactical-lite": createTacticalStrategy({ maxDepth: 1, maxNodes: 8, branchLimit: 6 }),
  tactical: tacticalStrategy,
};

function pilotFor(pilot: Pilot, deck: Candidate): AIStrategy {
  const experimental =
    traumaOverwatchPilotVariants.get(deck.pilotId) ?? panamRiverPilots.get(deck.pilotId);
  if (experimental && pilot !== "tactical") {
    throw new Error("Deck specialist variants require full Tactical");
  }
  const strategy = experimental ?? bindStrategyToDeck(pilots[pilot], deck.pilotId);
  return {
    ...strategy,
    decideChoice: {
      ...strategy.decideChoice,
      chooseFirstPlayer: (_choice, ctx) => ({
        kind: "command",
        move: "resolveFirstPlayer",
        args: { goFirst: ctx.playerId === "p1" },
      }),
    },
  };
}

export function evaluateTrial(trial: Trial): Cell {
  const { candidate, rival, pilot } = trial;
  const candidatePilot = pilotFor(pilot, candidate);
  const rivalPilot = pilotFor(pilot, rival);
  const results: GamePair[] = [];
  for (let i = trial.start; i < trial.start + trial.pairs; i++) {
    // The rival and seed index are identical for all candidates in a batch.
    const seed = `${trial.seed}/${rival.id}/${i}`;
    const failures: string[] = [];
    function game(candidateFirst: boolean): Outcome {
      const result = runAutoMatch({
        players: createTestPlayers(),
        decks: candidateFirst
          ? [deckListFromGenerated(candidate, "p1"), deckListFromGenerated(rival, "p2")]
          : [deckListFromGenerated(rival, "p1"), deckListFromGenerated(candidate, "p2")],
        strategies: candidateFirst ? [candidatePilot, rivalPilot] : [rivalPilot, candidatePilot],
        seed,
        catalog,
      });
      if (
        result.automationConcessionApplied ||
        !result.winnerId ||
        (result.reason !== "winCondition" && result.reason !== "deckOut")
      ) {
        failures.push(`${seed}/${candidateFirst ? "first" : "second"}: ${result.reason}`);
        return "invalid";
      }
      return result.winnerId === (candidateFirst ? "p1" : "p2") ? "win" : "loss";
    }
    results.push({ first: game(true), second: game(false), failures });
  }
  return { candidate: candidate.id, rival: rival.id, results };
}

if (!isMainThread) {
  const port = parentPort;
  if (!port) throw new Error("Missing evaluation worker port");
  port.on("message", (trial: Trial) => port.postMessage(evaluateTrial(trial)));
}

/** Dynamic scheduling keeps slow matches from blocking an entire worker shard. */
export async function runTrials(trials: Trial[], workers: number): Promise<Cell[]> {
  if (!Number.isSafeInteger(workers) || workers < 1) throw new Error("Invalid worker count");
  if (workers === 1) return trials.map(evaluateTrial);
  let next = 0;
  const result: Cell[] = [];
  await Promise.all(
    Array.from({ length: Math.min(workers, trials.length) }, async () => {
      const worker = new Worker(new URL("./meta-deck-eval.ts", import.meta.url));
      try {
        while (next < trials.length) {
          const index = next++;
          result[index] = await new Promise<Cell>((resolve, reject) => {
            const onExit = (code: number) =>
              reject(new Error(`Evaluation worker exited (${code})`));
            const onError = (error: Error) => reject(error);
            worker.once("exit", onExit);
            worker.once("error", onError);
            worker.once("message", (cell: Cell) => {
              worker.off("exit", onExit);
              worker.off("error", onError);
              resolve(cell);
            });
            worker.postMessage(trials[index]);
          });
        }
      } finally {
        await worker.terminate();
      }
    }),
  );
  return result;
}

export interface GauntletOptions {
  candidates: Candidate[];
  rivals: Candidate[];
  pairs: number[];
  pilot: Pilot;
  seed: string;
  workers: number;
  /** Smaller chunks spread long matchups across workers. */
  chunkSize?: number;
}

export async function runGauntlet(options: GauntletOptions): Promise<Cell[]> {
  const { candidates, rivals, pairs, pilot, seed, workers } = options;
  const chunk = options.chunkSize;
  if (
    pairs.length !== rivals.length ||
    pairs.some((count) => !Number.isSafeInteger(count) || count < 1) ||
    (chunk !== undefined && (!Number.isSafeInteger(chunk) || chunk < 1))
  ) {
    throw new Error("Provide a positive number of seed pairs per rival and a valid chunk size");
  }
  const jobs = candidates.flatMap((candidate) =>
    rivals.map((rival, i) => ({ candidate, rival, count: pairs[i]! })),
  );
  let next = 0;
  const groups = jobs.map(({ candidate, rival, count }) => {
    const start = next;
    const trials: Trial[] = [];
    const size = chunk ?? count;
    for (let offset = 0; offset < count; offset += size) {
      trials.push({
        candidate,
        rival,
        pilot,
        seed,
        start: offset,
        pairs: Math.min(size, count - offset),
      });
      next++;
    }
    return { candidate: candidate.id, rival: rival.id, start, end: next, trials };
  });
  const cells = await runTrials(
    groups.flatMap((group) => group.trials),
    workers,
  );
  return groups.map(({ candidate, rival, start, end }) => ({
    candidate,
    rival,
    results: cells.slice(start, end).flatMap((cell) => cell.results),
  }));
}
