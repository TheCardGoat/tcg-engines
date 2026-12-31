// Load each policy with its own search helpers. The match referee and replay
// both use the current reducer. See docs/nineteen-hold-losses.md.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRiftboundExpert } from "../src/bot.ts";
import { tournamentDecks } from "../src/practice-decks.ts";
import { applyAction } from "../src/reducer.ts";
import { replayGame, type RecordedAction } from "../src/replay.ts";
import type { Action, GameConfig, PlayerId } from "../src/types.ts";
import { postBanProfile } from "./post-ban-profile.ts";
import { replayEnding } from "./replay-ending.ts";
import { createGame } from "../src/setup.ts";

const [referencePath, candidateId, opponentId, seedArg, profile] = process.argv.slice(2);
const seed = Number(seedArg);
if (
  !referencePath ||
  !candidateId ||
  !opponentId ||
  !Number.isSafeInteger(seed) ||
  seed < 1 ||
  seed > 0xffffffff ||
  (profile !== "quick" && profile !== "review")
)
  throw new Error("Usage: post-ban-match.ts REFERENCE DECK OPPONENT SEED quick|review");

const candidateDeck = tournamentDecks[candidateId];
const opponentDeck = tournamentDecks[opponentId];
if (!candidateDeck || !opponentDeck) throw new Error("Unknown tournament deck");
const reference = await import(pathToFileURL(resolve(referencePath)).href);
const candidatePath = process.env.POST_BAN_CANDIDATE;
const candidateFactory: typeof createRiftboundExpert = candidatePath
  ? (await import(pathToFileURL(resolve(candidatePath)).href)).createRiftboundExpert
  : createRiftboundExpert;
const options = postBanProfile(profile);

const selectedSeat = process.env.POST_BAN_SEAT;
if (selectedSeat && selectedSeat !== "p1" && selectedSeat !== "p2")
  throw new Error("POST_BAN_SEAT must be p1 or p2");
for (const seat of ["p1", "p2"] as const) {
  if (selectedSeat && seat !== selectedSeat) continue;
  const candidateOptions =
    profile === "review" && process.env.POST_BAN_REVIEW_EQUIPMENT === "off"
      ? { ...options, equipmentDevelopment: false }
      : options;
  const candidate = candidateFactory(candidateOptions);
  const opponent: ReturnType<typeof createRiftboundExpert> =
    reference.createRiftboundExpert(options);
  const config: GameConfig = {
    players: seat === "p1" ? [candidateDeck, opponentDeck] : [opponentDeck, candidateDeck],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed,
  };
  let state = createGame(config);
  let ending: ReturnType<typeof replayEnding> | undefined;
  const history: RecordedAction[] = [];
  const paymentDeclinesAfterSearchFailure: { player: PlayerId; command: number }[] = [];
  const candidateNativeBudgetDeclines: { player: PlayerId; command: number }[] = [];
  while (!state.winner && history.length < 700) {
    const actor = state.prompt?.player ?? state.priority;
    let action: Action;
    try {
      const decision = (actor === seat ? candidate : opponent)(state);
      if (
        decision.nodes >
        Math.min(decision.effectiveLimits?.maxNodes ?? options.maxNodes, options.maxNodes)
      )
        throw new Error("Expert exceeded the node limit");
      action = decision.action;
      if (
        actor === seat &&
        decision.depth === 0 &&
        decision.exhausted &&
        action.type === "payEffect" &&
        !action.pay
      )
        candidateNativeBudgetDeclines.push({ player: actor, command: history.length + 1 });
    } catch (error) {
      // Optional, symmetric adjudication for historical policies that exhaust
      // the budget before reaching the native decline. Mark each affected game.
      if (
        process.env.POST_BAN_DECLINE_ON_EXHAUSTION !== "1" ||
        state.prompt?.type !== "effectPayment" ||
        !state.resolution ||
        !(
          error instanceof Error &&
          error.message === "No legal action found within the expert search budget"
        )
      )
        throw error;
      action = { type: "payEffect", pay: false };
      paymentDeclinesAfterSearchFailure.push({ player: actor, command: history.length + 1 });
    }
    const result = applyAction(state, actor, action);
    if (!result.ok) throw new Error(result.error);
    if (result.state.winner) ending = replayEnding(state, result.state);
    state = result.state;
    history.push({ player: actor, action });
  }
  const trace = JSON.stringify(history);
  const traceHash = createHash("sha256").update(trace).digest("hex");
  if (JSON.stringify(replayGame(config, history)) !== JSON.stringify(state))
    throw new Error(`Replay diverged for ${candidateId} in ${seat} on seed ${seed}`);
  const replayDirs = new Set([
    process.env.POST_BAN_REPLAY_DIR,
    state.winner === seat ? undefined : process.env.POST_BAN_LOSS_DIR,
  ]);
  for (const dir of replayDirs) {
    if (!dir) continue;
    mkdirSync(dir, { recursive: true });
    const path = resolve(dir, `${candidateId}-${opponentId}-${profile}-${seed}-${seat}.json`);
    writeFileSync(path, JSON.stringify({ config, actions: history, traceHash }));
  }
  console.log(
    JSON.stringify({
      candidateId,
      opponentId,
      seed,
      profile,
      candidateOptions,
      seat,
      winner: state.winner ?? null,
      points: [state.players.p1.points, state.players.p2.points],
      actions: history.length,
      ending,
      lastScoringMethod: [...state.events]
        .reverse()
        .find(
          (event) =>
            event.player === state.winner && (event.type === "hold" || event.type === "conquer"),
        )?.type,
      traceHash,
      ...(paymentDeclinesAfterSearchFailure.length ? { paymentDeclinesAfterSearchFailure } : {}),
      ...(candidateNativeBudgetDeclines.length ? { candidateNativeBudgetDeclines } : {}),
    }),
  );
  if (!state.winner) process.exitCode = 1;
}
