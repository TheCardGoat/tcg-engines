import type { Timing } from "@tcg/riftbound-types";
import { activatedAbilities, battlefieldActivatedAbilities } from "./abilities.ts";
import { applyAction } from "./reducer.ts";
import {
  ambushLocation,
  board,
  canPlayBanished,
  definition,
  keyword,
  playAbility,
  trashPlayOptions,
} from "./queries.ts";
import type { RecordedAction } from "./replay.ts";
import type { Action, GameState, PlayerId, PriorityPreferences } from "./types.ts";

export function priorityPreferences(state: GameState, player: PlayerId): PriorityPreferences {
  return {
    mode: "auto",
    holdNext: false,
    skipResourceOnly: true,
    ...state.priorityPreferences?.[player],
  };
}

export interface PriorityWindow {
  kind: "none" | "decision" | "main" | "chain" | "focus";
  response: "none" | "possible" | "resource-only";
  autoPass: boolean;
}

/** A negative proof over timing permissions, not a bounded bot suggestion list.
 * Potentially timed cards/abilities keep the window open, even if a complex
 * payment or target search might later show them unavailable. No opponent hand
 * or deck order is consulted. In particular, empty resource pools prove nothing.
 */
function possibleResponse(state: GameState, player: PlayerId): boolean {
  const timed = (timing: Timing | undefined) =>
    timing === "reaction" || (!state.chain.length && timing === "action");
  for (const card of Object.values(state.cards)) {
    if (card.controller !== player) continue;
    if (
      ["hand", "champion", "hidden"].includes(card.zone) ||
      trashPlayOptions(state, player, card).length ||
      canPlayBanished(state, player, card)
    ) {
      const behavior = playAbility(state, card);
      if (!behavior) continue;
      if (card.zone === "hidden") {
        if (card.hiddenTurn !== undefined && card.hiddenTurn < state.turn) return true;
      } else if (
        timed(behavior.timing) ||
        keyword(state, card, "quickDraw") > 0 ||
        state.battlefields.some((field) =>
          ambushLocation(state, player, definition(card), field.id),
        )
      )
        return true;
    }
  }
  for (const card of board(state, player))
    if (activatedAbilities(state, card).some(({ ability }) => timed(ability.timing))) return true;
  return state.battlefields.some((field) =>
    battlefieldActivatedAbilities(state, player, field).some(({ ability }) =>
      timed(ability.timing),
    ),
  );
}

/** Basic rune opportunities can be waived, but rune-triggered choices/effects cannot. */
function resourceOpportunity(
  state: GameState,
  player: PlayerId,
): "none" | "resource-only" | "possible" {
  let found = false;
  for (const card of board(state, player)) {
    if (definition(card).kind !== "rune") continue;
    for (const mode of ["energy", "power"] as const) {
      const result = applyAction(state, player, { type: "rune", card: card.id, mode });
      if (!result.ok) continue;
      found = true;
      const next = result.state;
      if (
        next.prompt ||
        next.winner ||
        next.priority !== player ||
        JSON.stringify(next.chain) !== JSON.stringify(state.chain) ||
        JSON.stringify(next.triggers) !== JSON.stringify(state.triggers) ||
        next.events
          .slice(state.events.length)
          .some((event) => !["rune", "exhausted", "recycled"].includes(event.type))
      )
        return "possible";
    }
  }
  return found ? "resource-only" : "none";
}

export function priorityWindow(state: GameState, player: PlayerId): PriorityWindow {
  if (state.winner || state.priority !== player)
    return { kind: "none", response: "none", autoPass: false };
  if (state.prompt || state.suspendedAction || state.phase === "mulligan")
    return { kind: "decision", response: "none", autoPass: false };
  const kind = state.chain.length
    ? "chain"
    : state.showdown && !state.showdown.closed
      ? "focus"
      : "main";
  if (kind === "main") return { kind, response: "none", autoPass: false };
  const preferences = priorityPreferences(state, player);
  // Full Control and the one-shot hold take precedence over every convenience.
  if (preferences.mode === "full-control" || preferences.holdNext)
    return { kind, response: "possible", autoPass: false };
  const response = possibleResponse(state, player)
    ? "possible"
    : resourceOpportunity(state, player);
  return {
    kind,
    response,
    autoPass: response === "none" || (response === "resource-only" && preferences.skipResourceOnly),
  };
}

export function priorityPassLabel(state: Pick<GameState, "chain" | "showdown">): string {
  if (state.chain.length) return "Pass priority";
  if (state.showdown)
    return state.showdown.combat && state.showdown.passes === 1
      ? "Pass focus · proceed to damage"
      : "Pass focus";
  return "End turn";
}

export type PriorityActionResult =
  | { ok: true; state: GameState; records: RecordedAction[] }
  | { ok: false; state: GameState; error: string };

/** Interactive command boundary. Commit the complete payment/play atomically,
 * then re-evaluate each newly opened window. Every automatic pass is an ordinary
 * recorded native action, so replay never guesses historical user preferences.
 * applyAction remains the single-action reducer for previews and exact replay.
 */
export function applyPriorityActions(
  state: GameState,
  player: PlayerId,
  actions: readonly Action[],
): PriorityActionResult {
  if (!state.players[player] || !actions.length || actions.length > 64)
    return { ok: false, state, error: "Invalid action sequence" };
  let next = state;
  const records: RecordedAction[] = [];
  for (const action of actions) {
    const result = applyAction(next, player, action);
    if (!result.ok) return { ok: false, state, error: result.error };
    next = result.state;
    records.push({ player, action: structuredClone(action) });
  }
  // Corrections must not resolve triggers or pass priority as a side effect.
  if (actions.some((action) => action.type === "manualCorrection"))
    return { ok: true, state: next, records };
  // A bounded drain can stop safely with a manual window. It never rolls back
  // a legal player decision or guesses how to answer a choice.
  for (let count = 0; count < 128 && priorityWindow(next, next.priority).autoPass; count++) {
    const actor = next.priority;
    const action: Action = { type: "pass" };
    const result = applyAction(next, actor, action);
    if (!result.ok) break;
    next = result.state;
    records.push({ player: actor, action });
  }
  return { ok: true, state: next, records };
}
