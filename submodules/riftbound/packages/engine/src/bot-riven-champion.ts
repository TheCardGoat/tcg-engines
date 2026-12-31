import type { Cost } from "@tcg/riftbound-types";
import { preparePayment } from "./bot-review-tactics.ts";
import { board, definition, other } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Quote = (
  action: Extract<Action, { type: "play" }>,
) => Pick<Cost, "energy" | "power"> | undefined;

/** While behind, check for a field discount that puts the chosen champion in reach. */
export function rivenChampionPlan(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  const owner = state.players[player];
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.suspendedAction ||
    state.players[other(player)].points <= owner.points ||
    !owner.chosenChampion
  )
    return;
  const champion = state.cards[owner.chosenChampion];
  if (champion?.zone !== "champion" || champion.cardId !== "rad-114-167") return;
  const permanents = board(state, player);
  const energy =
    owner.energy +
    permanents.filter((card) => card.ready && definition(card).kind === "rune").length;
  const printed = definition(champion).cost;
  if (
    energy !== printed.energy - 1 ||
    !permanents.some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
    )
  )
    return;
  for (const field of state.battlefields) {
    if (field.controller !== player || field.contested) continue;
    const action: Extract<Action, { type: "play" }> = {
      type: "play",
      card: champion.id,
      location: field.id,
    };
    const price = quote(action);
    if (!price || price.energy > energy) continue;
    const payment = preparePayment(state, player, { ...printed, ...price }, probe, true);
    if (payment && probe(payment.state, player, action)?.ok)
      return [...payment.path, { state: payment.state, action }];
  }
}
