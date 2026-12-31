// Run with Bun. Each seed plays all sixteen seeker matchups, once with the
// practice bot in each seat. Both games in a pair start from the same deal.
import {
  applyMove,
  chooseBotMove,
  createGame,
  projectGame,
  starterDecks,
  isBotStrategy,
} from "../src/index";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { GameView, Move, Seat } from "../src/types";

const { values: flags } = parseArgs({
  options: {
    start: { type: "string" },
    seeds: { type: "string" },
    baseline: { type: "string", default: "raider" },
    bot: { type: "string", default: "balanced" },
    "baseline-module": { type: "string" },
  },
});
function integerFlag(name: "start" | "seeds", defaultValue: number) {
  const value = Number(flags[name] ?? defaultValue);
  if (!Number.isSafeInteger(value) || value < 1)
    throw new RangeError(`--${name} must be a positive integer`);
  return value;
}
const start = integerFlag("start", 1);
const seeds = integerFlag("seeds", 2);
const baseline = flags.baseline;
const strategy = flags.bot;
if (!isBotStrategy(strategy)) throw new Error("Unknown --bot strategy: " + strategy);
if (baseline !== "random" && !isBotStrategy(baseline))
  throw new Error("Unknown --baseline opponent: " + baseline);

// A previous checkout can supply the opponent policy. Both seats still use
// the current engine and the same projected view contract.
const baselineModule = flags["baseline-module"];
if (baselineModule && baseline === "random")
  throw new Error("--baseline-module requires a bot strategy");
const opponentMove: typeof chooseBotMove = baselineModule
  ? (await import(pathToFileURL(resolve(baselineModule)).href)).chooseBotMove
  : chooseBotMove;
if (typeof opponentMove !== "function") throw new Error("Missing chooseBotMove export");

function rng(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}
function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function randomMove(view: GameView, random: () => number): Move {
  const choices = view.moves.filter((move) => move.kind !== "mulliganToggle");
  // Uniform over action kinds avoids giving staging nine times the weight per card.
  const kinds = [...new Set(choices.map((move) => move.kind))];
  const kind = pick(kinds, random);
  return pick(
    choices.filter((move) => move.kind === kind),
    random,
  );
}

type Summary = {
  games: number;
  wins: number;
  scoreWins: number;
  refreshWins: number;
  scoreLosses: number;
  refreshLosses: number;
  draws: number;
  decisions: number;
  rounds: number;
};
function tally(): Summary {
  return {
    games: 0,
    wins: 0,
    scoreWins: 0,
    refreshWins: 0,
    scoreLosses: 0,
    refreshLosses: 0,
    draws: 0,
    decisions: 0,
    rounds: 0,
  };
}
const total = tally();
const bySeeker = Object.fromEntries(starterDecks.map((deck) => [deck.name, tally()]));
const byOpening = { first: tally(), second: tally() };
function districtTally() {
  return { network: 0, council: 0, archives: 0, consecutivePairs: 0, repeats: 0 };
}
const delves = districtTally();
const baselineDelves = districtTally();
const botMoves: Record<string, number> = {};
for (let seed = start; seed < start + seeds; seed++) {
  for (const [left, a] of starterDecks.entries())
    for (const [right, b] of starterDecks.entries()) {
      const dealSeed = (Math.imul(seed, 65537) + 4 * left + right) >>> 0;
      const firstPlayer: Seat = dealSeed % 2 === 0 ? 0 : 1;
      for (const botSeat of [0, 1] as const) {
        let game = createGame({ seed: dealSeed, decks: [a.id, b.id], firstPlayer });
        const botRandom = rng(dealSeed ^ 0x598632af);
        const random = rng(dealSeed ^ 0x8d912f3d);
        const previousDistrict: Move["district"][] = [];
        let steps = 0;
        while (game.winner === null) {
          if (++steps > 3000)
            throw new Error(
              `Decision limit exceeded: deal=${dealSeed}, botSeat=${botSeat}, phase=${game.phase}`,
            );
          const view = projectGame(game, game.actor);
          const move =
            game.actor === botSeat
              ? chooseBotMove(view, strategy, botRandom)
              : baseline === "random"
                ? randomMove(view, random)
                : opponentMove(view, baseline, random);
          if (!move || !view.moves.some((offered) => offered.id === move.id))
            throw new Error(`Missing or illegal choice: deal=${dealSeed}, step=${steps}`);
          if (game.actor === botSeat) botMoves[move.kind] = (botMoves[move.kind] ?? 0) + 1;
          if (move.kind === "delve" && move.district) {
            const stats = game.actor === botSeat ? delves : baselineDelves;
            stats[move.district]++;
            if (previousDistrict[game.actor]) stats.consecutivePairs++;
            if (previousDistrict[game.actor] === move.district) stats.repeats++;
            previousDistrict[game.actor] = move.district;
          }
          game = applyMove(game, game.actor, move.id);
        }
        const victory = game.winner === botSeat;
        const scored = game.players.some((player) => player.score.length >= 3);
        for (const stats of [
          total,
          bySeeker[botSeat === 0 ? a.name : b.name],
          byOpening[botSeat === firstPlayer ? "first" : "second"],
        ]) {
          stats.games++;
          stats.rounds += game.round;
          stats.decisions += steps;
          if (game.winner === "draw") stats.draws++;
          else if (victory) {
            stats.wins++;
            if (scored) stats.scoreWins++;
            else stats.refreshWins++;
          } else if (scored) stats.scoreLosses++;
          else stats.refreshLosses++;
        }
      }
    }
}
console.log(
  JSON.stringify(
    {
      strategy,
      baseline,
      baselineModule,
      start,
      seeds,
      total,
      byOpening,
      bySeeker,
      botMoves,
      delves,
      baselineDelves,
    },
    null,
    2,
  ),
);
