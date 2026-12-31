import { playActions } from "./actions.ts";
import { preparePayment } from "./bot-review-tactics.ts";
import { board, definition, hiddenCapacity, keyword, might, other, units } from "./queries.ts";
import type { Action, ActionResult, CardInstance, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

/** Use Evelynn's once-per-turn draw and the concealed card's free base cost. */
export function evelynnHiddenPlan(state: GameState, player: PlayerId, probe: Probe) {
  if (state.prompt || state.chain.length || state.phase !== "main" || state.priority !== player)
    return;
  const permanents = board(state, player);
  if (!permanents.some((c) => c.zone === "legend" && !c.createdBy && c.cardId === "rad-153-167"))
    return;
  const hidden = Object.values(state.cards).filter(
    (card) => card.zone === "hidden" && card.controller === player,
  );
  for (const card of hidden) {
    if (
      card.hiddenTurn === undefined ||
      card.hiddenTurn >= state.turn ||
      definition(card).kind === "spell"
    )
      continue;
    // During the opponent's turn the draw also costs a discard. Commit early only to defend this battlefield.
    if (
      state.turnPlayer !== player &&
      !(
        state.showdown?.location === card.location &&
        units(state, other(player), card.location).length
      )
    )
      continue;
    let attempts = 0;
    for (const action of playActions(state, player, card)) {
      if (++attempts > 2) break;
      if (probe(state, player, action)?.ok) return [{ state, action }];
    }
  }
  if (state.showdown || state.turnPlayer !== player) return;
  const runes = permanents.filter((card) => definition(card).kind === "rune");
  const owner = state.players[player];
  if (
    runes.length < 3 &&
    !owner.freeHide &&
    !Object.values(owner.power).some((amount) => amount > 0)
  )
    return;

  // Prefer a field that can retain control until the next opportunity to reveal.
  const defense = (location: string) =>
    units(state, player)
      .filter((card) => card.location === location)
      .reduce((sum, card) => sum + might(state, card), 0);
  const field = state.battlefields
    .filter(
      (field) =>
        field.controller === player &&
        hidden.filter((card) => card.location === field.id).length <
          hiddenCapacity(state, player, field.id),
    )
    .sort((a, b) => defense(b.id) - defense(a.id))[0];
  if (!field) return;
  const options = [...owner.hand, owner.chosenChampion]
    .flatMap((id) => (id && state.cards[id] ? [state.cards[id]] : []))
    .filter(
      (card) =>
        (card.zone === "hand" || card.zone === "champion") &&
        keyword(state, card, "hidden") &&
        definition(card).kind !== "spell",
    );
  const value = (card: CardInstance) =>
    definition(card).cost.energy +
    (definition(card).kind === "unit" ? 2 : 0) +
    (card.cardId === "sfd-139-221" ? 2 : 0); // Edge of Night attaches for free when revealed.
  const card = options.sort((a, b) => value(b) - value(a))[0];
  if (!card) return;
  const payment = preparePayment(
    state,
    player,
    { energy: 0, power: owner.freeHide ? 0 : 1, domains: [] },
    probe,
    true,
  );
  if (!payment) return;
  const action: Action = { type: "hide", card: card.id, location: field.id };
  if (probe(payment.state, player, action)?.ok)
    return [...payment.path, { state: payment.state, action }];
}
