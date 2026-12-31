import {
  applyMatchAction,
  availableMatchBattlefields,
  createMatch,
  type GameConfig,
  type MatchAction,
  type MatchState,
  type PlayerId,
} from "@tcg/riftbound-engine";
import type { BotMatch } from "./bot-match";

/** Local practice uses the official setup for the selected match length. */
export function createBotSeries(
  seed: number,
  players: GameConfig["players"],
  bestOf: 1 | 3 = 3,
): MatchState {
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2147483647)
    throw new Error("Enter a whole number from 1 to 2147483647.");
  const match = createMatch({
    players,
    seed,
    bestOf,
    policy: "tournament",
    format: "unlimited",
    // One-game practice includes the optional opening sideboard exchange.
    ...(bestOf === 1 && { bestOfOneSideboarding: true }),
  });
  return prepareBotSeries(match);
}

function command(state: MatchState, player: PlayerId, action: MatchAction): MatchState {
  const result = applyMatchAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

/** Bot choices are committed before the human field is revealed. */
export function prepareBotSeries(state: MatchState): MatchState {
  let next = state;
  if (next.phase === "selectBattlefields" && !next.selected.p2) {
    const field = availableMatchBattlefields(next, "p2")[0];
    if (!field) throw new Error("The bot has no available battlefield.");
    next = command(next, "p2", { type: "selectBattlefield", cardId: field });
  }
  if (next.phase === "sideboarding" && !next.ready.p2)
    next = command(next, "p2", { type: "confirmPreparation" });
  if (next.phase === "prepareGame") {
    if (!next.firstPlayer && next.chooser === "p2")
      next = command(next, "p2", { type: "chooseFirstPlayer", player: "p2" });
    if (next.firstPlayer && !next.ready.p2)
      next = command(next, "p2", { type: "confirmPreparation" });
  }
  return next;
}

export function chooseBotSeriesPreparation(state: MatchState, action: MatchAction): MatchState {
  return prepareBotSeries(command(state, "p1", action));
}

/** Open a new recording from the exact native match game, including its starter. */
export function recordBotSeriesGame(state: MatchState): BotMatch {
  if (state.phase !== "playing" || !state.game || !state.selected.p1 || !state.selected.p2)
    throw new Error("Finish game preparation first.");
  const config: GameConfig = {
    players: [state.decks.p1, state.decks.p2],
    seed: state.rng,
    firstPlayer: state.firstPlayer,
    format: state.format,
    battlefields: [state.selected.p1, state.selected.p2],
  };
  return {
    botPolicy: "expert-full-information-v1",
    session: {
      runtimeMode: "automated",
      kind: "human-vs-bot",
      config,
      state: state.game,
      revision: 0,
      actions: [],
    },
    frames: [{ state: state.game, label: "Opening position", events: state.game.events }],
    cursor: 0,
  };
}

/** Apply only newly recorded native actions. Game results close exactly once. */
export function advanceBotSeries(state: MatchState, before: BotMatch, after: BotMatch): MatchState {
  if (state.phase !== "playing" || state.game !== before.session.state)
    throw new Error("The series position changed.");
  let next = state;
  for (const entry of after.session.actions.slice(before.session.revision))
    next = command(next, entry.player, { type: "gameAction", action: entry.action });
  // The recorder and match reducer use the same deterministic engine. Share the
  // recorded instance so subsequent stale-position checks remain identity based.
  return { ...next, game: after.session.state };
}

/** Resolve an expired preparation from its untouched starting snapshot. */
export function finishExpiredBotSideboarding(base: MatchState): MatchState {
  if (base.phase !== "sideboarding") throw new Error("No sideboarding is in progress.");
  let next = prepareBotSeries(base);
  for (let step = 0; step < 8; step++) {
    if (next.phase === "playing") return next;
    if (next.phase === "sideboarding") {
      next = chooseBotSeriesPreparation(next, { type: "confirmPreparation" });
    } else if (next.phase === "selectBattlefields") {
      const cardId = availableMatchBattlefields(next, "p1")[0];
      if (!cardId) throw new Error("No available battlefield for the next game.");
      next = chooseBotSeriesPreparation(next, { type: "selectBattlefield", cardId });
    } else if (next.phase === "prepareGame") {
      next = chooseBotSeriesPreparation(
        next,
        next.firstPlayer
          ? { type: "confirmPreparation" }
          : { type: "chooseFirstPlayer", player: "p1" },
      );
    } else throw new Error("Cannot continue an expired preparation.");
  }
  throw new Error("Preparation did not finish.");
}
