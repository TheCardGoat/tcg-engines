import { candidateActions } from "./actions.ts";
import { hasVexLegend } from "./bot-vex-plan.ts";
import { definition, might } from "./queries.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

/** Keep an early attacker and one combat trick, or find a bearer for opening Equipment. */
export function vexReviewMulligan(state: GameState, player: PlayerId) {
  if (state.phase !== "mulligan" || !hasVexLegend(state, player)) return;
  const hand = state.players[player].hand.map((id) => state.cards[id]);
  const first = state.firstPlayer === player;
  const firstTurnEnergy = first ? 2 : 3;
  const discipline = hand.filter((card) => card.cardId === "ogn-058-298");
  const drawGear = hand.find((card) => card.cardId === "rad-106-167");
  if (
    discipline.length >= 2 &&
    drawGear &&
    hand.some(
      (card) =>
        definition(card).kind === "unit" &&
        definition(card).cost.energy <= firstTurnEnergy &&
        might(state, card) > 0,
    )
  ) {
    // Keep an attacker and one Discipline. Exchange the spare trick and slow draw gear.
    return {
      type: "mulligan" as const,
      cards: hand
        .filter((card) => card === discipline[0] || card === drawGear)
        .map((card) => card.id),
    };
  }
  if (!hand.some((card) => definition(card).tags.includes("Equipment"))) return;
  if (
    hand.some((card) => {
      const def = definition(card);
      return def.kind === "unit" && def.cost.energy <= firstTurnEnergy;
    })
  )
    return;

  let best: Extract<Action, { type: "mulligan" }> | undefined;
  let bestScore = -Infinity;
  for (const action of candidateActions(state, player)) {
    if (action.type !== "mulligan") continue;
    const kept = hand.filter((card) => !action.cards.includes(card.id));
    const deckhand = kept.some((card) => card.cardId === "ogn-176-298");
    const boots = kept.some((card) => card.cardId === "sfd-133-221");
    const earlyUnit = kept.some((card) => {
      const def = definition(card);
      return def.kind === "unit" && def.cost.energy <= 4;
    });
    const duplicates = kept.length - new Set(kept.map((card) => card.cardId)).size;
    const score =
      action.cards.length * 3 +
      (deckhand ? (first ? 7 : 12) : 0) +
      (earlyUnit ? 2.5 : 0) +
      (deckhand && boots ? 2 : 0) -
      2 * duplicates;
    if (score > bestScore) {
      bestScore = score;
      best = action;
    }
  }
  return best;
}
