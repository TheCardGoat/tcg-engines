import {
  applyPriorityActions,
  createGame,
  type Action,
  type GameConfig,
  type GameState,
  type PlayerId,
  type RecordedAction,
} from "@tcg/riftbound-engine";
import { RIFTBOUND_DEMO_DECK, riftboundDecider } from "./practice";

export type AutomatedPracticeKind = "human-vs-bot" | "bot-vs-bot";

/** Local automated sessions have no join, hot-seat, or seat-takeover operation. */
export interface AutomatedSession {
  readonly runtimeMode: "automated";
  readonly correctionMode?: boolean;
  readonly kind: AutomatedPracticeKind;
  readonly config: GameConfig;
  readonly state: GameState;
  readonly revision: number;
  readonly actions: readonly RecordedAction[];
}

export function createAutomatedSession(
  kind: AutomatedPracticeKind,
  seed: number,
  decks: GameConfig["players"] = [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
  battlefields?: GameConfig["battlefields"],
): AutomatedSession {
  const config: GameConfig = {
    players: decks,
    seed,
    firstPlayer: "p1",
    ...(battlefields ? { battlefields } : {}),
  };
  return {
    runtimeMode: "automated",
    kind,
    config,
    state: createGame(config),
    revision: 0,
    actions: [],
  };
}

export function automatedSeatKind(session: AutomatedSession, player: PlayerId): "human" | "bot" {
  return session.kind === "human-vs-bot" && player === "p1" ? "human" : "bot";
}

/** Command source is selected by the application, never by a player payload. */
export function advanceAutomatedSession(
  session: AutomatedSession,
  source: "human" | "bot",
  action: Action,
  expectedRevision: number,
): AutomatedSession {
  if (expectedRevision !== session.revision) throw new Error("The practice position changed.");
  if (session.state.winner) throw new Error("This practice game has ended.");
  const correction = action.type === "manualCorrection";
  if (correction && (!session.correctionMode || source !== "human"))
    throw new Error("Enable board correction before editing.");
  if (session.correctionMode && !correction && action.type !== "concede")
    throw new Error("Exit board correction before continuing play.");
  const player = correction
    ? "p1"
    : (action.type === "concede" || action.type === "setPriority") && source === "human"
      ? "p1"
      : riftboundDecider(session.state);
  if (!correction && automatedSeatKind(session, player) !== source)
    throw new Error("This seat is controlled by the other participant.");
  const result = applyPriorityActions(session.state, player, [action]);
  if (!result.ok) throw new Error(result.error);
  return {
    ...session,
    state: result.state,
    revision: session.revision + result.records.length,
    actions: [...session.actions, ...result.records],
  };
}

/** Commit a confirmed funding plan without exposing partially spent resources.
 * The caller publishes only the returned session; native actions remain separate in replay.
 */
export function advanceAutomatedPayment(
  session: AutomatedSession,
  source: "human" | "bot",
  actions: readonly Action[],
  expectedRevision: number,
): AutomatedSession {
  if (expectedRevision !== session.revision) throw new Error("The practice position changed.");
  if (session.correctionMode) throw new Error("Exit board correction before continuing play.");
  const last = actions.at(-1);
  const replacement =
    session.state.prompt?.type === "replacementPayment" &&
    actions.length === 2 &&
    last?.type === "payDeathReplacement" &&
    last.pay;
  if (
    !last ||
    actions.length > 64 ||
    actions.slice(0, -1).some((action) => action.type !== "rune") ||
    (last.type !== "play" && last.type !== "activate" && !replacement)
  )
    throw new Error(
      "A grouped payment plan must end with a play, activation, or confirmed replacement.",
    );
  const actor = riftboundDecider(session.state);
  if (automatedSeatKind(session, actor) !== source)
    throw new Error("This seat is controlled by the other participant.");
  const result = applyPriorityActions(session.state, actor, actions);
  if (!result.ok) throw new Error(result.error);
  return {
    ...session,
    state: result.state,
    revision: session.revision + result.records.length,
    actions: [...session.actions, ...result.records],
  };
}
