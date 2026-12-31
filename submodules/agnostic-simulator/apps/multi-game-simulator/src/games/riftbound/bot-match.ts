import type { BotStepEvidence } from "./bot-review";
import type { Action, GameConfig, GameEvent, GameState, PlayerId } from "@tcg/riftbound-engine";
import { applyAction } from "@tcg/riftbound-engine";
import { getGameplayCardName } from "@tcg/riftbound-cards/gameplay";
import {
  advanceAutomatedSession,
  advanceAutomatedPayment,
  createAutomatedSession,
  type AutomatedSession,
  type AutomatedPracticeKind,
} from "./automated-session";
import { riftboundActionLabel, riftboundChainLabel } from "./practice";

/** Bound a local inspection run. Reaching the limit is not a game result. */
export const BOT_MATCH_ACTION_LIMIT = 2000;

export interface BotMatchFrame {
  readonly state: GameState;
  readonly actor?: PlayerId;
  readonly label: string;
  readonly events: readonly GameEvent[];
}

export type BotPolicy =
  | "first-suggested-action-v1"
  | "expert-full-information-v1"
  | `expert-review-v${number}`;

export interface BotMatch {
  readonly botPolicy: BotPolicy;
  readonly session: AutomatedSession;
  readonly frames: readonly BotMatchFrame[];
  readonly cursor: number;
  /** Before-state for the current grouped presentation; raw frames stay intact. */
  readonly presentationFrom?: number;
}

export function createBotMatch(
  seed: number,
  decks?: GameConfig["players"],
  botPolicy: BotPolicy = "first-suggested-action-v1",
): BotMatch {
  return createRecordedAutomatedMatch("bot-vs-bot", seed, decks, botPolicy);
}

/** Both automated modes share recording; session ownership still controls every action. */
export function createRecordedAutomatedMatch(
  kind: AutomatedPracticeKind,
  seed: number,
  decks?: GameConfig["players"],
  botPolicy: BotPolicy = "expert-full-information-v1",
  battlefields?: GameConfig["battlefields"],
): BotMatch {
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
    throw new Error("Use a whole-number seed from 1 to 4294967295.");
  const session = createAutomatedSession(kind, seed, decks, battlefields);
  return {
    botPolicy,
    session,
    frames: [{ state: session.state, label: "Opening position", events: session.state.events }],
    cursor: 0,
  };
}

export function seekBotMatch(match: BotMatch, cursor: number): BotMatch {
  if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor >= match.frames.length)
    throw new Error("That action is not in this recording.");
  return { ...match, cursor, presentationFrom: undefined };
}

/** Commit one paid play atomically in the UI while preserving native replay steps. */
export function advanceBotPayment(
  match: BotMatch,
  actions: readonly Action[],
  revision: number,
): BotMatch {
  if (actions.length < 2) throw new Error("A grouped payment requires funding actions.");
  return advanceRecordedAutomatedPayment(match, "bot", actions, revision);
}

export function advanceRecordedAutomatedPayment(
  match: BotMatch,
  source: "human" | "bot",
  actions: readonly Action[],
  revision: number,
): BotMatch {
  if (match.cursor !== match.session.revision)
    throw new Error("Return to the latest action first.");
  return appendSessionFrames(
    match,
    advanceAutomatedPayment(match.session, source, actions, revision),
  );
}

export function botPresentationStart(match: BotMatch, cursor: number): number {
  return cursor === match.cursor
    ? (match.presentationFrom ?? Math.max(0, cursor - 1))
    : Math.max(0, cursor - 1);
}

export function presentedBotFrame(match: BotMatch, cursor = match.cursor): BotMatchFrame {
  const frame = match.frames[cursor]!;
  const from = botPresentationStart(match, cursor);
  return from === cursor - 1 || cursor === 0
    ? frame
    : {
        ...frame,
        events: match.frames.slice(from + 1, cursor + 1).flatMap((entry) => [...entry.events]),
      };
}

/** New actions can only extend the live position; history is a read-only recording. */
export function advanceBotMatch(
  match: BotMatch,
  action: Action,
  expectedRevision: number,
): BotMatch {
  return advanceRecordedAutomatedMatch(match, "bot", action, expectedRevision);
}

export function advanceRecordedAutomatedMatch(
  match: BotMatch,
  source: "human" | "bot",
  action: Action,
  expectedRevision: number,
): BotMatch {
  if (match.cursor !== match.session.revision)
    throw new Error("Return to the latest action first.");
  if (match.session.revision >= BOT_MATCH_ACTION_LIMIT)
    throw new Error("Action limit reached. Export the trace to inspect this unfinished game.");
  const session = advanceAutomatedSession(match.session, source, action, expectedRevision);
  return appendSessionFrames(match, session);
}

/** Preserve a frame for each native action, including server-style automatic passes. */
function appendSessionFrames(match: BotMatch, session: AutomatedSession): BotMatch {
  if (session.revision > BOT_MATCH_ACTION_LIMIT)
    throw new Error("Action limit reached. Export the trace to inspect this unfinished game.");
  let before = match.session.state;
  const frames = [...match.frames];
  for (const { player, action } of session.actions.slice(match.session.actions.length)) {
    const result = applyAction(before, player, action);
    if (!result.ok) throw new Error(result.error);
    const lastSequence = before.events.at(-1)?.sequence ?? -1;
    frames.push({
      state: result.state,
      actor: player,
      label: riftboundActionLabel(before, action),
      events: result.state.events.filter((event) => event.sequence > lastSequence),
    });
    before = result.state;
  }
  return { ...match, session, cursor: session.revision, frames, presentationFrom: match.cursor };
}

export function botObjectLabel(state: GameState, id: string): string {
  if (id === "p1" || id === "p2") return id === "p1" ? "Bot 1" : "Bot 2";
  if (id === "p1:base" || id === "p2:base") return id === "p1:base" ? "Bot 1 base" : "Bot 2 base";
  const card = state.cards[id] ?? state.battlefields.find((field) => field.id === id);
  return card ? getGameplayCardName(card.cardId) : (riftboundChainLabel(state, id) ?? id);
}

export function botEventLabel(state: GameState, event: GameEvent): string {
  return [
    event.type.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " "),
    event.player && botObjectLabel(state, event.player),
    event.card && botObjectLabel(state, event.card),
    event.amount !== undefined && String(event.amount),
    event.location && `at ${botObjectLabel(state, event.location)}`,
    event.source && `from ${botObjectLabel(state, event.source)}`,
  ]
    .filter((part) => part !== undefined && part !== false && part !== "")
    .join(" · ");
}

/** Local diagnostic artifact, deliberately separate from hosted player replay storage. */
export function exportBotMatch(
  match: BotMatch,
  error: string | null = null,
  review: readonly BotStepEvidence[] = [],
): string {
  return JSON.stringify(
    {
      schemaVersion: 2,
      game: "riftbound",
      mode: match.session.kind,
      rulesVersion: match.session.state.rulesVersion,
      bot: match.botPolicy,
      config: match.session.config,
      actions: match.session.actions,
      viewedAction: match.cursor,
      review,
      frames: match.frames,
      result: match.session.state.winner ?? null,
      error,
    },
    null,
    2,
  );
}
