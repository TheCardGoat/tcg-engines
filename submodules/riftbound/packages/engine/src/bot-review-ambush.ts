import { candidateActions } from "./actions.ts";
import { activatedAbilities, battlefieldActivatedAbilities } from "./abilities.ts";
import { preparePayment } from "./bot-review-tactics.ts";
import { definition, other, playAbility, playLocations } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

export function hasReviewAmbushThreat(state: GameState, player: PlayerId): boolean {
  // This estimate deliberately passes through combat. It must not displace
  // the response search when a hidden card, fast play or activated ability
  // could change that combat. Nor should it interrupt an already funded plan.
  if (state.players[player].energy || Object.values(state.players[player].power).some(Boolean))
    return false;
  const fast = (timing: string | undefined) => timing === "action" || timing === "reaction";
  if (
    Object.values(state.cards).some((card) => {
      if (card.controller !== player) return false;
      if (card.zone === "hidden") return true;
      if (card.zone === "hand") {
        const ability = playAbility(state, card);
        if (fast(ability?.timing) || ability?.keywords?.quickDraw || ability?.keywords?.ambush)
          return true;
      }
      return activatedAbilities(state, card).some(({ ability }) => fast(ability.timing));
    }) ||
    state.battlefields.some((field) =>
      battlefieldActivatedAbilities(state, player, field).some(({ ability }) =>
        fast(ability.timing),
      ),
    )
  )
    return false;
  const enemy = other(player);
  return state.players[enemy].hand.some((id) => {
    const card = definition(state.cards[id]);
    return (
      card.kind === "unit" &&
      playLocations(state, enemy, card).some((location) =>
        state.battlefields.some((field) => field.id === location && field.controller === player),
      )
    );
  });
}

/** Compare completed deployments with a funded enemy ambush on the next turn.
 * This is a bounded, unanswered reply estimate, not a forced-win claim. All
 * payments, entry effects, combat and death triggers use native commands. */
export function reviewAmbushReply(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  evaluate: (state: GameState) => number,
): GameState | undefined {
  const enemy = other(player);
  if (
    state.winner ||
    state.turnPlayer !== enemy ||
    state.phase !== "main" ||
    state.chain.length ||
    state.prompt ||
    state.showdown
  )
    return;
  let exhausted = false;
  const checkedProbe: Probe = (position, seat, action) => {
    const result = probe(position, seat, action);
    if (!result) exhausted = true;
    return result;
  };
  const settle = (start: GameState): GameState | undefined => {
    let current = start;
    for (let step = 0; step < 24 && !current.winner; step++) {
      if (!current.prompt && !current.chain.length && !current.showdown) return current;
      const seat = current.prompt?.player ?? current.priority;
      const choices: Iterable<Action> = current.prompt
        ? candidateActions(current, seat)
        : [{ type: "pass" }];
      let advanced = false;
      for (const action of choices) {
        if (action.type === "rune") continue;
        const result = checkedProbe(current, seat, action);
        if (!result) return;
        if (result.ok) {
          current = result.state;
          advanced = true;
          break;
        }
      }
      if (!advanced) return;
    }
    return current.winner ? current : undefined;
  };
  let worst = state;
  const seen = new Set<string>();
  for (const id of state.players[enemy].hand) {
    const card = definition(state.cards[id]);
    if (card.kind !== "unit" || seen.has(card.id)) continue;
    seen.add(card.id);
    const locations = playLocations(state, enemy, card).filter((location) =>
      state.battlefields.some((field) => field.id === location && field.controller === player),
    );
    if (!locations.length) continue;
    const payment = preparePayment(state, enemy, card.cost, checkedProbe);
    if (exhausted) return;
    if (!payment) continue;
    for (const location of locations) {
      const played = checkedProbe(payment.state, enemy, { type: "play", card: id, location });
      if (!played) return;
      if (!played.ok) continue;
      const result = settle(played.state);
      if (!result) return;
      if (evaluate(result) < evaluate(worst)) worst = result;
    }
  }
  return worst;
}
