import { preparePayment } from "./bot-review-tactics.ts";
import { board, definition, keyword, units } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

/** Fund a ready Sprite to contest a battlefield this turn. Normally preserve
 * the Energy for an affordable permanent unit. */
export function lilliaSpritePlan(
  state: GameState,
  player: PlayerId,
  probe: (state: GameState, player: PlayerId, action: Action) => ActionResult | null,
  preferReadySprite = false,
) {
  if (
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.turnPlayer !== player ||
    state.phase !== "main" ||
    state.priority !== player
  )
    return;
  const permanents = board(state, player);
  const bloom = permanents.find(
    (c) => c.zone === "legend" && c.cardId === "unl-189-219" && c.ready,
  );
  if (!bloom) return;
  const capacity =
    state.players[player].energy +
    permanents.filter((card) => definition(card).kind === "rune" && card.ready).length;
  const deployments = [...state.players[player].hand, state.players[player].chosenChampion];
  if (
    !preferReadySprite &&
    deployments.some((id) => {
      if (!id) return false;
      const card = state.cards[id];
      return (
        (card.zone === "hand" || card.zone === "champion") &&
        definition(card).kind === "unit" &&
        definition(card).cost.energy <= capacity
      );
    })
  )
    return;

  const temporary = units(state, player).filter((unit) => keyword(state, unit, "temporary")).length;
  const energy = Math.max(0, 4 - temporary);
  if (energy > capacity) return;
  const payment = preparePayment(state, player, { energy, power: 0, domains: [] }, probe);
  if (!payment) return;
  const action: Action = { type: "activate", card: bloom.id, ability: 0 };
  if (probe(payment.state, player, action)?.ok)
    return [...payment.path, { state: payment.state, action }];
}
