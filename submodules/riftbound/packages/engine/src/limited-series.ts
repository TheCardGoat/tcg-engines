import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { hasCardKind } from "@tcg/riftbound-types";
import { registerLimitedDeck } from "./limited-deck.ts";
import type { LimitedRegistration, LimitedDeck } from "./limited-deck.ts";
import { createLimitedGame } from "./setup.ts";
import { applyAction, startPreparedRoundClock } from "./reducer.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

type FieldSlot = number | null;
interface Seat {
  current: LimitedRegistration;
  used: number[];
  field?: FieldSlot;
}
export interface LimitedSeries {
  eventId?: string;
  eventSeats?: [string, string];
  eventRound?: number;
  eventRoundMode?: "swiss" | "elimination";
  winner?: PlayerId;
  matchConclusion?: "absence";
  chooser?: PlayerId;
  awaitingRoundStart?: boolean;
  drawnStarter?: PlayerId;
  phase: "select" | "revealed" | "playing" | "finished";
  seats: Record<PlayerId, Seat>;
  wins: Record<PlayerId, number>;
  maySideboard: boolean;
  games: number;
  game?: GameState;
}
export function createLimitedSeries(
  first: LimitedRegistration,
  second: LimitedRegistration,
  options?: { awaitingRoundStart?: boolean },
): LimitedSeries {
  if (
    first.pool.bestOf !== 3 ||
    second.pool.bestOf !== 3 ||
    first.pool.format !== second.pool.format
  )
    throw new Error("Both registrations must be for the same best-of-three Limited format");
  const seat = (registration: LimitedRegistration): Seat => ({
    current: structuredClone(registration),
    used: [],
  });
  return {
    phase: "select",
    ...(options?.awaitingRoundStart && { awaitingRoundStart: true }),
    seats: { p1: seat(first), p2: seat(second) },
    wins: { p1: 0, p2: 0 },
    maySideboard: false,
    games: 0,
  };
}

/** Pool indices identify physical copies. A fresh blank is always available. */
export function availableLimitedBattlefields(state: LimitedSeries, actor: PlayerId): FieldSlot[] {
  const seat = state.seats[actor];
  if (state.phase !== "select" || seat.field !== undefined) return [];
  const { pool } = seat.current;
  return [
    ...pool.cards.flatMap((id, slot) => {
      const card = getGameplayCard(id);
      return hasCardKind(card, "battlefield") &&
        !card.token &&
        card.behavior &&
        !pool.bannedNames?.includes(card.name) &&
        !seat.used.includes(slot)
        ? [slot]
        : [];
    }),
    null,
  ];
}

/** Lock the seat's deck and selection privately until both players are ready. */
export function selectLimitedBattlefield(
  state: LimitedSeries,
  actor: PlayerId,
  field: FieldSlot,
  deck?: LimitedDeck,
): LimitedSeries {
  if (!availableLimitedBattlefields(state, actor).includes(field))
    throw new Error("Unavailable battlefield copy");
  if (deck && !state.maySideboard) throw new Error("Sideboarding is closed");
  const seat = state.seats[actor];
  const chosen = field === null ? null : seat.current.pool.cards[field];
  const current = registerLimitedDeck(seat.current.pool, {
    ...(deck ?? seat.current.deck),
    battlefields: [chosen],
  });
  const seats = {
    ...state.seats,
    [actor]: {
      ...seat,
      current,
      field,
    },
  };
  if (seats.p1.field === undefined || seats.p2.field === undefined) return { ...state, seats };
  return { ...state, seats, phase: "revealed", maySideboard: false };
}

/** Rules 403.6–7 permit inspection of one's own sideboard and counting the opponent's. */
export function viewLimitedSideboards(state: LimitedSeries, viewer: PlayerId) {
  const opponent = viewer === "p1" ? "p2" : "p1";
  return {
    sideboard: [...state.seats[viewer].current.sideboard],
    opponentSideboardCount: state.seats[opponent].current.sideboard.length,
  };
}

export function viewLimitedBattlefields(state: LimitedSeries, viewer: PlayerId) {
  const fields: Partial<Record<PlayerId, string | null>> = {};
  for (const player of ["p1", "p2"] as const) {
    const seat = state.seats[player];
    if (seat.field !== undefined && (state.phase !== "select" || viewer === player))
      fields[player] = seat.field === null ? null : seat.current.pool.cards[seat.field];
  }
  return fields;
}

export function startLimitedSeriesGame(
  state: LimitedSeries,
  setup?: { seed: number; firstPlayer: PlayerId; decidedBy?: PlayerId },
): LimitedSeries {
  if (state.phase !== "revealed") throw new Error("Reveal both battlefields before starting");
  if (state.chooser && !state.drawnStarter && setup?.decidedBy !== state.chooser)
    throw Error("The designated player chooses first or last");
  if (!setup) return { ...state, phase: "playing" };
  if (state.drawnStarter && setup.firstPlayer !== state.drawnStarter)
    throw Error("Keep the previous starter after a drawn game");
  return {
    ...state,
    phase: "playing",
    game: createLimitedGame(
      [state.seats.p1.current, state.seats.p2.current],
      setup.seed,
      setup.firstPlayer,
      { awaitingRoundStart: state.awaitingRoundStart },
    ),
  };
}

/** A corrective restart re-deals the current configuration within the same match game. */
export function restartLimitedSeriesGame(state: LimitedSeries): LimitedSeries {
  const previous = state.game;
  if (state.phase !== "playing" || !previous || previous.winner)
    throw new Error("No unresolved Limited game is in progress");
  const game = createLimitedGame(
    [state.seats.p1.current, state.seats.p2.current],
    previous.rng,
    previous.firstPlayer,
    { awaitingRoundStart: state.awaitingRoundStart },
  );
  game.roundEnd = structuredClone(previous.roundEnd);
  game.winOnNextPoint = previous.winOnNextPoint;
  return { ...state, game };
}

export function startLimitedSeriesRoundClock(state: LimitedSeries): LimitedSeries {
  if (!state.awaitingRoundStart || state.phase === "finished")
    throw Error("No pending Limited round start");
  const next = { ...state };
  delete next.awaitingRoundStart;
  if (!state.game) return next;
  const result = startPreparedRoundClock(state.game);
  if (!result.ok) throw Error(result.error);
  next.game = result.state;
  return next.game.winner
    ? finishLimitedSeriesGame(next, { type: "win", winner: next.game.winner })
    : next;
}

export function applyLimitedSeriesAction(
  state: LimitedSeries,
  actor: PlayerId,
  action: Action,
): LimitedSeries {
  if (state.phase !== "playing" || !state.game)
    throw new Error("Start a playable Limited game first");
  const result = applyAction(state.game, actor, action);
  if (!result.ok) throw new Error(result.error);
  const next = { ...state, game: result.state };
  return next.game.winner
    ? finishLimitedSeriesGame(next, { type: "win", winner: next.game.winner })
    : next;
}

/** Record a confirmed outcome. A pre-reveal penalty consumes neither player's battlefield. */
export function finishLimitedSeriesGame(
  state: LimitedSeries,
  outcome:
    | { type: "draw" }
    | { type: "win"; winner: PlayerId }
    | { type: "gameLoss"; loser: PlayerId },
): LimitedSeries {
  if (state.phase === "finished" || (state.phase !== "playing" && outcome.type !== "gameLoss"))
    throw new Error("No game awaiting this outcome");
  const games = state.games + 1;
  if (outcome.type === "draw")
    return {
      ...state,
      phase: "revealed",
      drawnStarter: state.game?.firstPlayer ?? state.drawnStarter,
      game: undefined,
      games,
      maySideboard: false,
    };
  const winner = outcome.type === "win" ? outcome.winner : outcome.loser === "p1" ? "p2" : "p1";
  const wins = { ...state.wins, [winner]: state.wins[winner] + 1 };
  const clear = ({ field, current, used }: Seat): Seat => ({
    current,
    used: state.phase !== "select" && typeof field === "number" ? [...used, field] : used,
  });
  return {
    ...state,
    wins,
    ...(wins[winner] === 2 && { winner }),
    ...(state.eventSeats && { chooser: winner === "p1" ? ("p2" as const) : ("p1" as const) }),
    drawnStarter: undefined,
    game: undefined,
    games,
    phase: wins[winner] === 2 ? "finished" : "select",
    maySideboard: wins[winner] < 2 && !(state.games === 0 && state.phase !== "playing"),
    seats: { p1: clear(state.seats.p1), p2: clear(state.seats.p2) },
  };
}
