import { validationDirectory } from "./bot-evidence.ts";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

interface Game {
  first: string;
  second: string;
  seed: number;
  expertSeat: "p1" | "p2";
  winner: string | null;
  points: number[];
  actions: number;
  error: string | null;
  replayMatches: boolean;
  nodes: number;
  milliseconds: number;
  decisionP95Ms: number;
  traceHash: string;
}
interface Job {
  file: string;
  version: string;
}
interface Report {
  games: Game[];
  expectedGames: number;
  sourceHash: string;
  runtimeHash: string;
}
const directory = resolve(validationDirectory);
const manifest: {
  jobs: Job[];
  expectedGames: number;
  candidateVersion?: string;
  controlVersion?: string;
} = JSON.parse(readFileSync(resolve(directory, "manifest.json"), "utf8"));
const reports = manifest.jobs.flatMap((job) =>
  existsSync(resolve(directory, job.file))
    ? [{ job, report: JSON.parse(readFileSync(resolve(directory, job.file), "utf8")) as Report }]
    : [],
);
const all = reports.flatMap(({ job, report }) =>
  report.games.map((game) => ({ ...game, version: job.version })),
);
const tally = (games: Game[]) => ({
  games: games.length,
  wins: games.filter((game) => game.winner === game.expertSeat && !game.error && game.replayMatches)
    .length,
  losses: games.filter(
    (game) => game.winner && game.winner !== game.expertSeat && !game.error && game.replayMatches,
  ).length,
  failures: games.filter((game) => game.error || !game.replayMatches || !game.winner).length,
  exactReplays: games.filter((game) => game.replayMatches).length,
});
const revised = all.filter((game) => game.version === (manifest.candidateVersion ?? "v3"));
const group = (key: (g: Game) => string) =>
  Object.fromEntries(
    [...new Set(revised.map(key))]
      .sort()
      .map((value) => [value, tally(revised.filter((g) => key(g) === value))]),
  );
const key = (g: Game) => `${g.seed}/${g.first}/${g.second}/${g.expertSeat}`;
const controls = all.filter((game) => game.version === (manifest.controlVersion ?? "v2"));
const pairs = controls.flatMap((old) => {
  const current = revised.find((game) => key(game) === key(old));
  return current
    ? [
        {
          key: key(old),
          oldWin: old.winner === old.expertSeat,
          newWin: current.winner === current.expertSeat,
          sameTrace: old.traceHash === current.traceHash,
          valid: !old.error && !current.error && old.replayMatches && current.replayMatches,
        },
      ]
    : [];
});
const summary = {
  expectedGames: manifest.expectedGames,
  completedGames: all.length,
  complete: all.length === manifest.expectedGames,
  sourceHashes: [...new Set(reports.map(({ report }) => report.sourceHash))],
  runtimeHashes: [...new Set(reports.map(({ report }) => report.runtimeHash))],
  candidate: tally(revised),
  control: tally(controls),
  byDeck: group((g) => (g.expertSeat === "p1" ? g.first : g.second)),
  bySeed: group((g) => String(g.seed)),
  bySeat: group((g) => g.expertSeat),
  paired: {
    games: pairs.length,
    identicalActionTraces: pairs.filter((p) => p.valid && p.sameTrace).length,
    improved: pairs.filter((p) => p.valid && !p.oldWin && p.newWin).length,
    regressed: pairs.filter((p) => p.valid && p.oldWin && !p.newWin).length,
    pairs,
  },
  revisedLosses: revised.filter((g) => g.winner !== g.expertSeat || g.error || !g.replayMatches),
};
writeFileSync(resolve(directory, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      complete: summary.complete,
      completed: all.length,
      candidate: summary.candidate,
      control: summary.control,
      byDeck: summary.byDeck,
      identicalActionTraces: summary.paired.identicalActionTraces,
      improved: summary.paired.improved,
      regressed: summary.paired.regressed,
    },
    null,
    2,
  ),
);
