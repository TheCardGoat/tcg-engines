import {
  applyMove,
  createGame,
  getAutomaticPass,
  getLegalMoves,
  isBotStrategy,
  type BotStrategy,
  starterDecks,
  type GameState,
  type Move,
  type Seat,
} from "@tcg/hubworld-aidalon-engine";

export type PracticeMode = "bot" | "hotseat";

const storageKey = "tcg.hubworld-aidalon.practice.v1";
interface Opening {
  seed: number;
  decks: [string, string];
  firstPlayer: Seat;
}
export type PriorityMode = "Manual" | "Smart" | "Full auto-pass";
export function shouldYield(mode: PriorityMode, moves: Move[]) {
  return (
    moves.some(isPriorityPass) &&
    (mode === "Full auto-pass" || (mode === "Smart" && moves.every(isPriorityPass)))
  );
}
interface MatchRecord extends Opening {
  advanceEmpty?: boolean;
  priorityMode?: PriorityMode;
  moves: string[];
  mode?: PracticeMode;
  strategy?: BotStrategy;
}
export interface Session {
  record: MatchRecord;
  state: GameState;
}

export function newSession(
  decks: [string, string],
  firstPlayer: Seat,
  mode: PracticeMode,
  strategy: BotStrategy = "balanced",
): Session {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const opening = { decks, firstPlayer, seed };
  return {
    record: { ...opening, mode, strategy: mode === "bot" ? strategy : undefined, moves: [] },
    state: createGame(opening),
  };
}

export function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const record = JSON.parse(raw) as MatchRecord;
    if (
      (record.advanceEmpty !== undefined && typeof record.advanceEmpty !== "boolean") ||
      !Number.isInteger(record.seed) ||
      (record.priorityMode !== undefined &&
        !["Manual", "Smart", "Full auto-pass"].includes(record.priorityMode)) ||
      (record.mode !== undefined && record.mode !== "bot" && record.mode !== "hotseat") ||
      (record.strategy !== undefined && !isBotStrategy(record.strategy)) ||
      !Array.isArray(record.decks) ||
      record.decks.length !== 2 ||
      !record.decks.every((id) => starterDecks.some((deck) => deck.id === id)) ||
      (record.firstPlayer !== 0 && record.firstPlayer !== 1) ||
      !Array.isArray(record.moves) ||
      !record.moves.every((id) => typeof id === "string")
    )
      return null;
    let state = createGame(record);
    for (const id of record.moves) state = applyMove(state, state.actor, id);
    return { state, record };
  } catch {
    return null;
  }
}

export function saveSession(session: Session): boolean {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(session.record));
    return true;
  } catch {
    return false;
  }
}

export function isPriorityPass(move: Move): boolean {
  return move.kind === "pass" || move.kind === "passReaction";
}

export function playMove(
  session: Session,
  id: string,
  passThroughRound: Partial<Record<Seat, number>> = {},
): Session {
  let state = applyMove(session.state, session.state.actor, id);
  const moves = [...session.record.moves, id];
  while (state.winner === null) {
    if (
      session.record.mode === "bot" &&
      state.actor === 0 &&
      session.record.priorityMode === "Manual"
    )
      break;
    // A seat can yield its own optional windows. Otherwise use only public information.
    const pass =
      session.record.mode !== "bot" && passThroughRound[state.actor] === state.round
        ? getLegalMoves(state, state.actor).find(isPriorityPass)
        : getAutomaticPass(state);
    if (!pass) break;
    moves.push(pass.id);
    state = applyMove(state, state.actor, pass.id);
  }
  return { state, record: { ...session.record, moves } };
}
