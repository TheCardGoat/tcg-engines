import { candidateActions } from "./actions.ts";
import { definition, might } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Mulligan = Extract<Action, { type: "mulligan" }>;

/** Compare the replacement hands available to the full-information pilot. */
export function lilliaOpening(
  state: GameState,
  player: PlayerId,
  probe: (action: Mulligan) => ActionResult | undefined,
) {
  const capacity = state.firstPlayer === player ? 2 : 3;
  function attackers(position: GameState) {
    return position.players[player].hand
      .map((id) => position.cards[id])
      .filter(
        (card) =>
          definition(card).kind === "unit" &&
          definition(card).cost.energy <= capacity &&
          might(position, card) > 0,
      );
  }
  if (attackers(state).length) return;
  let best: { action: Mulligan; score: number } | undefined;
  for (const action of candidateActions(state, player)) {
    if (action.type !== "mulligan") continue;
    const result = probe(action);
    if (!result) break;
    if (!result.ok) continue;
    const ready = attackers(result.state);
    if (!ready.length) continue;
    const hand = result.state.players[player].hand.map((id) => result.state.cards[id]);
    const followUp = hand.filter(
      (card) => definition(card).kind === "unit" && definition(card).cost.energy <= capacity + 2,
    );
    const strength = Math.max(...ready.map((card) => might(result.state, card)));
    const score =
      strength * 2 +
      Math.min(2, followUp.length) * 3 +
      new Set(hand.map((card) => card.cardId)).size -
      action.cards.length * 0.1;
    if (!best || score > best.score) best = { action, score };
  }
  return best;
}
