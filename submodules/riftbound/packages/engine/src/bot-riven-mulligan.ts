import { candidateActions } from "./actions.ts";
import { immediateEffects } from "./effect-walk.ts";
import { board, definition, other } from "./queries.ts";
import type { Action, CardInstance, GameState, PlayerId } from "./types.ts";

function openingHandValue(cards: CardInstance[], goesSecond: boolean) {
  const seen = new Set<string>();
  let value = 0;
  let units = 0;
  let earlyUnits = 0;
  let twoEnergyUnit = false;
  let blade = false;
  for (const card of cards) {
    const def = definition(card);
    if (def.kind === "unit") {
      units++;
      if (def.cost.energy <= 2) {
        twoEnergyUnit = true;
        earlyUnits++;
        value += 8;
      } else if (def.cost.energy === 3) {
        earlyUnits++;
        value += goesSecond ? 8 : 6;
      } else if (card.cardId === "unl-150-219") value += 6; // Vex, Apathetic
      else if (card.cardId === "ven-044-166") value += 4; // Astral Heron
      else if (card.cardId === "unl-147-219") value -= 3; // Baron Nashor
      else value += 3;
    } else if (card.cardId === "rad-150-167") {
      blade = true;
      value += 8;
    } else if (card.cardId === "ogn-058-298") value += 2.5; // Discipline
    else if (card.cardId === "rad-106-167") value += 1.5; // The Good Stuff
    else if (card.cardId === "ogn-045-298" || card.cardId === "ogn-169-298") value++;
    if (seen.has(card.cardId)) value -= def.kind === "unit" ? 3 : 4;
    seen.add(card.cardId);
  }
  // The second seat has access to a third Energy on its first turn.
  const turnOnePlay = twoEnergyUnit || (goesSecond && earlyUnits > 0);
  return value + (turnOnePlay ? 11 : 0) + 3 * Math.min(earlyUnits, 2) + (units && blade ? 4 : 0);
}

/** With an early unit, preserve Defy against a known counter and exchange duplicate combat tricks. */
export function rivenReviewMulligan(
  state: GameState,
  player: PlayerId,
): Extract<Action, { type: "mulligan" }> | undefined {
  if (state.phase !== "mulligan") return;
  const hand = state.players[player].hand.map((id) => state.cards[id]);
  const tricks = hand.filter((card) => card.cardId === "ogn-058-298");
  if (tricks.length < 2 || !hand.some((card) => card.cardId === "ogn-045-298")) return;
  const energy = state.firstPlayer === player ? 2 : 3;
  if (
    !hand.some((card) => definition(card).kind === "unit" && definition(card).cost.energy <= energy)
  )
    return;
  const hasCounter = state.players[other(player)].hand.some((id) => {
    const spell = definition(state.cards[id]);
    return (
      spell.cost.energy <= 4 &&
      spell.cost.power <= 1 &&
      [...immediateEffects(spell.behavior?.effects ?? [])].some(
        (effect) => effect.type === "counter",
      )
    );
  });
  if (hasCounter) return { type: "mulligan", cards: tricks.slice(0, 2).map((card) => card.id) };
}

/** Keep an early attacker and its Blade while replacing redundant or late cards. */
export function rivenMulligan(state: GameState, player: PlayerId) {
  if (
    state.phase !== "mulligan" ||
    !board(state, player).some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
    )
  )
    return;
  const hand = state.players[player].hand.map((id) => state.cards[id]);
  const replacementValue = 6.1;
  let selection: Extract<Action, { type: "mulligan" }> | undefined;
  let best = -Infinity;
  for (const action of candidateActions(state, player)) {
    if (action.type !== "mulligan") continue;
    const keep = hand.filter((card) => !action.cards.includes(card.id));
    const value =
      openingHandValue(keep, player !== state.firstPlayer) + action.cards.length * replacementValue;
    if (value > best) {
      best = value;
      selection = action;
    }
  }
  return selection;
}
