import { hasCardKind } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction } from "./reducer.ts";
import { projectGame } from "./view.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

/** Tournament 509: external reactions/communication require a trusted assessment. */
export interface DecisionAssessment {
  level: "casual" | "competitive" | "professional";
  immediate?: boolean;
  information: "none" | "opponentReaction" | "correctedPublicInformation" | "other";
  authority?: "floorJudge" | "headJudge" | "appealsJudge";
  /** Include the immediately preceding uninterrupted rune payments (509.5.a). */
  refundResources?: boolean;
}
/** Authoritative private checkpoint; never include this in player projections. */
export interface DecisionWindow {
  player: PlayerId;
  kind: "resources" | "spellOrAbility" | "permanent" | "choice";
  before: GameState;
  resourceBefore?: GameState;
  gainedInformation: boolean;
  source?: string;
  opponentLearnedPrivateInformation?: boolean;
  /** Uninterrupted rune actions, in payment order, for a judge-directed simple rewind. */
  runeActions?: Extract<Action, { type: "rune" }>[];
}
function knownCards(state: GameState, player: PlayerId): Set<string> {
  const view = projectGame(state, player);
  return new Set([
    ...view.cards.map((card) => card.id),
    ...(view.players[player].hand ?? []).map((card) => card.id),
    ...view.hidden.flatMap((card) => ("id" in card ? [card.id] : [])),
    ...(view.choiceCards ?? []).map((card) => card.id),
  ]);
}
function gainedInformation(before: GameState, after: GameState, player: PlayerId): boolean {
  const known = knownCards(before, player);
  if (before.rng !== after.rng) return true;
  for (const id of knownCards(after, player)) if (before.cards[id] && !known.has(id)) return true;
  return after.events
    .slice(before.events.length)
    .some(
      (event) =>
        (event.type === "draw" && event.player === player) ||
        (event.type === "lookedAtDeck" && (event.actor ?? event.player) === player) ||
        (event.type === "revealed" && event.card && !known.has(event.card)),
    );
}
/** Every accepted game action closes the previous window. Passing priority alone
 * retains focus (Core 313.3); passing focus or executing a chain item closes it.
 * Rune actions alone form an uninterrupted payment sequence for a following decision.
 */
export function decisionWindow(
  before: GameState,
  after: GameState,
  player: PlayerId,
  action: Action,
  previous?: DecisionWindow,
): DecisionWindow | undefined {
  if (
    action.type === "pass" &&
    before.chain.length > 0 &&
    before.chain.length === after.chain.length &&
    before.chain.every((item, index) => item.id === after.chain[index].id) &&
    before.showdown?.focus === after.showdown?.focus &&
    before.turn === after.turn &&
    !after.winner
  )
    return previous;
  if (
    ["pass", "endTurn", "mulligan", "concede", "cancelPlay"].includes(action.type) ||
    before.turn !== after.turn ||
    after.winner
  )
    return;
  const kind =
    action.type === "rune"
      ? "resources"
      : action.type === "activate"
        ? "spellOrAbility"
        : action.type === "play"
          ? hasCardKind(getGameplayCard(before.cards[action.card].cardId), "spell")
            ? "spellOrAbility"
            : "permanent"
          : "choice";
  return {
    player,
    kind,
    before: structuredClone(before),
    source: action.type === "play" || action.type === "activate" ? action.card : undefined,
    runeActions:
      previous?.kind === "resources" && previous.player === player && !previous.runeActions
        ? undefined
        : [
            ...(previous?.kind === "resources" && previous.player === player
              ? (previous.runeActions ?? [])
              : []),
            ...(action.type === "rune" ? [{ ...action }] : []),
          ],
    opponentLearnedPrivateInformation: after.events
      .slice(before.events.length)
      .some(
        (event) =>
          (event.type === "draw" && event.player !== player) ||
          (event.type === "lookedAtDeck" && (event.actor ?? event.player) !== player),
      ),
    resourceBefore:
      previous?.player === player && previous.kind === "resources"
        ? structuredClone(previous.resourceBefore ?? previous.before)
        : undefined,
    gainedInformation: gainedInformation(before, after, player),
  };
}
/** Change the latest decision, not a general remedy for earlier/randomized actions (701.5.d). */
export function reverseDecision(
  current: GameState,
  window: DecisionWindow | undefined,
  player: PlayerId,
  assessment: DecisionAssessment,
): { ok: true; game: GameState } | { ok: false; error: string } {
  if (!window || window.player !== player)
    return { ok: false, error: "No most recent decision by that player can be changed" };
  if (window.gainedInformation)
    return {
      ok: false,
      error:
        "The decision exposed new information or a random outcome; a general judge remedy is required",
    };
  if (current.turn !== window.before.turn || current.winner || current.roundEnd?.reached)
    return { ok: false, error: "The decision's turn or game has ended" };
  if (
    assessment.information !== "none" &&
    !(
      assessment.information === "correctedPublicInformation" &&
      assessment.authority === "headJudge"
    )
  )
    return {
      ok: false,
      error: "Decisions cannot change in response to new information or an opponent's reaction",
    };
  if (
    assessment.level !== "casual" &&
    window.kind !== "resources" &&
    !assessment.immediate &&
    !(
      assessment.information === "correctedPublicInformation" &&
      assessment.authority === "headJudge"
    )
  )
    return { ok: false, error: "Changing a gameplay decision at high OPL must be immediate" };
  return {
    ok: true,
    game: restoreDecisionCheckpoint(
      current,
      assessment.refundResources ? (window.resourceBefore ?? window.before) : window.before,
    ),
  };
}

function restoreDecisionCheckpoint(current: GameState, before: GameState): GameState {
  const game = structuredClone(before);
  // A clock announcement is external to the player's decision and must not disappear.
  let checkpoint: GameState | undefined = game;
  while (checkpoint) {
    checkpoint.roundEnd = current.roundEnd
      ? {
          ...structuredClone(current.roundEnd),
          remainingTurns: current.roundEnd.remainingTurns + current.turn - checkpoint.turn,
        }
      : undefined;
    checkpoint.winOnNextPoint = current.winOnNextPoint;
    checkpoint = checkpoint.suspendedAction?.checkpoint;
  }
  return game;
}

/** 701.5.b.2–3. The judge identifies the actual payment suffix; previously banked resources stay banked. */
export function rewindPaidAction(
  current: GameState,
  window: DecisionWindow | undefined,
  player: PlayerId,
  source: string,
  payment: readonly Extract<Action, { type: "rune" }>[],
): { ok: true; game: GameState } | { ok: false; error: string } {
  if (
    !window ||
    window.player !== player ||
    window.source !== source ||
    (window.kind !== "spellOrAbility" && window.kind !== "permanent")
  )
    return { ok: false, error: "No matching most recent card or ability" };
  if (current.turn !== window.before.turn || current.winner || current.roundEnd?.reached)
    return { ok: false, error: "The decision's turn or game has ended" };
  if (window.gainedInformation || window.opponentLearnedPrivateInformation)
    return { ok: false, error: "New information requires a general judge remedy" };
  let before = window.before;
  if (payment.length) {
    const actions = window.runeActions ?? [];
    const start = actions.length - payment.length;
    if (
      !window.resourceBefore ||
      start < 0 ||
      payment.some(
        (action, i) =>
          action.type !== "rune" ||
          action.card !== actions[start + i].card ||
          action.mode !== actions[start + i].mode,
      )
    )
      return { ok: false, error: "Payment must match the uninterrupted sequence of spent runes" };
    before = window.resourceBefore;
    for (const action of actions.slice(0, start)) {
      const result = applyAction(before, player, action);
      if (!result.ok) return { ok: false, error: "The rune sequence cannot be replayed" };
      before = result.state;
    }
    if (
      gainedInformation(before, window.before, player) ||
      gainedInformation(before, window.before, player === "p1" ? "p2" : "p1")
    )
      return { ok: false, error: "Payment exposed information requiring a general judge remedy" };
  }
  return { ok: true, game: restoreDecisionCheckpoint(current, before) };
}
