import { policyHash } from "./bot-evidence.ts";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { gameplayCards } from "@tcg/riftbound-cards/gameplay";
import { decideRiftboundExpert as frozenV1 } from "./reference/bot-v1.ts";
import { decideRiftboundExpert as frozenV2 } from "./reference/bot-v2.ts";
import { decideRiftboundExpert as frozenV3 } from "./reference/bot-v3.ts";
import { decideRiftboundExpert as frozenV4 } from "./reference/bot-v4.ts";
import { createGame, deckIssues } from "../src/setup.ts";
import { applyAction } from "../src/reducer.ts";
import { suggestedActions } from "../src/actions.ts";
import { decideRiftboundExpert, RIFTBOUND_EXPERT } from "../src/bot.ts";
import { replayGame } from "../src/replay.ts";
import type { RecordedAction } from "../src/replay.ts";
import { tournamentDecks } from "./tournament-decks.ts";

const seeds = (process.env.BOT_SEEDS ?? "17,119").split(",").map(Number);
const maxNodes = Number(process.env.BOT_NODES ?? 2048);
const actionLimit = Number(process.env.BOT_ACTION_LIMIT ?? 1000);
const baselineNodes = Number(process.env.BOT_BASELINE_NODES ?? 0);
const policies = new Map<
  string,
  { decide: typeof decideRiftboundExpert; id: string; path: string }
>([
  ["v1", { decide: frozenV1, id: "expert-oracle-v1", path: "./reference/bot-v1.ts" }],
  ["v2", { decide: frozenV2, id: "expert-oracle-v2", path: "./reference/bot-v2.ts" }],
  ["v3", { decide: frozenV3, id: "expert-oracle-v3", path: "./reference/bot-v3.ts" }],
  ["v4", { decide: frozenV4, id: "expert-oracle-v4", path: "./reference/bot-v4.ts" }],
  ["integrated", { decide: decideRiftboundExpert, id: RIFTBOUND_EXPERT.id, path: "../src/bot.ts" }],
]);
const policy = policies.get(process.env.BOT_REFERENCE ?? "integrated");
if (!policy) throw new Error("Unknown BOT_REFERENCE");
if (seeds.some((seed) => !Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff))
  throw new Error("BOT_SEEDS must contain positive 32-bit integer seeds");
if (!Number.isSafeInteger(actionLimit) || actionLimit < 1) throw new Error("Invalid action limit");
if (!Number.isSafeInteger(baselineNodes) || baselineNodes < 0)
  throw new Error("Invalid baseline budget");
const sourceHash = createHash("sha256")
  .update(policyHash())
  .update(readFileSync(new URL("../src/practice-decks.ts", import.meta.url)))
  .update(readFileSync(new URL("./los-angeles-decks.ts", import.meta.url)))
  .digest("hex");
const engineHash = createHash("sha256");
for (const file of readdirSync(new URL("../src/", import.meta.url)).sort()) {
  if (
    !file.endsWith(".ts") ||
    file.endsWith(".test.ts") ||
    file.endsWith(".d.ts") ||
    file.startsWith("test-")
  )
    continue;
  engineHash.update(file).update(readFileSync(new URL(`../src/${file}`, import.meta.url)));
}
const runtimeHash = engineHash.update(JSON.stringify(gameplayCards)).digest("hex");
const output = resolve(process.env.BOT_REPORT ?? "../../reports/expert-oracle/benchmark.json");
const entries = Object.entries(tournamentDecks);
const firstEntries = process.env.BOT_FIRST_DECK
  ? entries.filter(([id]) => id === process.env.BOT_FIRST_DECK)
  : entries;
const secondEntries = process.env.BOT_SECOND_DECK
  ? entries.filter(([id]) => id === process.env.BOT_SECOND_DECK)
  : entries;
const expertSeats = (["p1", "p2"] as const).filter(
  (seat) => !process.env.BOT_SEAT || process.env.BOT_SEAT === seat,
);
if (!secondEntries.length || !expertSeats.length) throw new Error("Unknown deck or seat filter");
if (!firstEntries.length) throw new Error("Unknown BOT_FIRST_DECK");
for (const [id, deck] of entries) {
  const issues = deckIssues(deck);
  if (issues.length) throw new Error(`${id}: ${issues.join("; ")}`);
}
mkdirSync(resolve(output, ".."), { recursive: true });
const games = [];
for (const seed of seeds)
  for (const [first, a] of firstEntries)
    for (const [second, b] of secondEntries)
      for (const expertSeat of expertSeats) {
        const config = { players: [a, b] as const, seed, firstPlayer: "p1" as const };
        let state = createGame(config);
        const actions: RecordedAction[] = [];
        const positions = new Set<string>();
        const latencies: number[] = [];
        let error: string | undefined;
        let nodes = 0;
        const started = performance.now();
        while (!state.winner && actions.length < actionLimit) {
          const player = state.prompt?.player ?? state.priority;
          const { events: _events, ...position } = state;
          const hash = createHash("sha256").update(JSON.stringify(position)).digest("hex");
          if (positions.has(hash)) {
            error = "repeated-position";
            break;
          }
          positions.add(hash);
          const start = performance.now();
          try {
            const decision = player === expertSeat ? policy.decide(state, { maxNodes }) : undefined;
            const action =
              decision?.action ??
              (baselineNodes
                ? frozenV1(state, { maxNodes: baselineNodes, depth: 1, beamWidth: 1 }).action
                : suggestedActions(state, player).next().value);
            if (!action) throw new Error("no-action");
            if (decision) {
              nodes += decision.nodes;
              latencies.push(performance.now() - start);
            }
            const result = applyAction(state, player, action);
            if (!result.ok) throw new Error(result.error);
            actions.push({ player, action });
            state = result.state;
            writeFileSync(
              output + ".progress.json",
              JSON.stringify({
                first,
                second,
                seed,
                expertSeat,
                actions: actions.length,
                turn: state.turn,
                points: [state.players.p1.points, state.players.p2.points],
                lastAction: action,
              }),
            );
          } catch (failure) {
            error = String(failure);
            break;
          }
        }
        if (!state.winner && !error) error = "action-limit";
        const replay = replayGame(config, actions);
        const replayMatches = JSON.stringify(replay) === JSON.stringify(state);
        latencies.sort((a, b) => a - b);
        const game = {
          first,
          second,
          seed,
          expertSeat,
          winner: state.winner ?? null,
          points: [state.players.p1.points, state.players.p2.points],
          actions: actions.length,
          error: error ?? null,
          replayMatches,
          nodes,
          milliseconds: Math.round(performance.now() - started),
          decisionP95Ms: Math.round(latencies[Math.floor(latencies.length * 0.95)] ?? 0),
          traceHash: createHash("sha256").update(JSON.stringify(actions)).digest("hex"),
        };
        games.push(game);
        mkdirSync(resolve(output, ".."), { recursive: true });
        writeFileSync(
          output,
          JSON.stringify(
            {
              strategy: { ...RIFTBOUND_EXPERT, id: policy.id },
              candidateSourceHash:
                policy.path === "../src/bot.ts"
                  ? policyHash()
                  : createHash("sha256")
                      .update(readFileSync(new URL(policy.path, import.meta.url)))
                      .digest("hex"),
              baselineSourceHash: createHash("sha256")
                .update(readFileSync(new URL("./reference/bot-v1.ts", import.meta.url)))
                .digest("hex"),
              baseline: baselineNodes ? "shallow-oracle" : "first-suggested-action",
              baselineNodes,
              maxNodes,
              actionLimit,
              sourceHash,
              runtimeHash,
              expectedGames:
                seeds.length * firstEntries.length * secondEntries.length * expertSeats.length,
              sources: [
                "https://riftbound.org/meta/tournaments/budapest-showdown-main-event-2026-11-28",
                "https://riftbound.org/meta/tournaments/riftbound-showdown-manila-2026-2026-11-27",
                "https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/",
                "https://playriftbound.com/en-us/news/organizedplay/los-angeles-top-decks/",
              ],
              games,
              wins: games.filter((g) => g.winner === g.expertSeat && !g.error && g.replayMatches)
                .length,
              failures: games.filter((g) => g.error || !g.replayMatches).length,
            },
            null,
            2,
          ) + "\n",
        );
        writeFileSync(
          output.replace(/\.json$/, `-${seed}-${first}-${second}-${expertSeat}-replay.json.gz`),
          gzipSync(JSON.stringify({ config, actions, state, error })),
        );
        console.log(JSON.stringify(game));
      }
if (games.some((game) => game.error || !game.replayMatches)) process.exitCode = 1;
