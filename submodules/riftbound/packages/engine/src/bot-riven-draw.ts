import type { Cost } from "@tcg/riftbound-types";
import { preparePayment } from "./bot-review-tactics.ts";
import { board, definition, units } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Quote = (
  action: Extract<Action, { type: "play" }>,
) => Pick<Cost, "energy" | "power"> | undefined;

/** Use Gold to fund The Good Stuff's off-domain draw on a defended battlefield. */
export function rivenGoldDraw(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.priority !== player ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.suspendedAction
  )
    return;
  const owner = state.players[player];
  if (owner.hand.length < 2 || owner.deck.length < 3) return;
  const gear = owner.hand
    .map((id) => state.cards[id])
    .find((card) => card.cardId === "rad-106-167");
  if (!gear) return;
  const permanents = board(state, player);
  if (
    !permanents.some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
    )
  )
    return;
  const gold = permanents.find(
    (card) => card.ready && (card.cardId === "unl-t05" || card.cardId === "sfd-t03"),
  );
  if (!gold) return;
  const field = state.battlefields
    .filter((field) => field.controller === player && !field.contested)
    .sort((a, b) => units(state, player, b.id).length - units(state, player, a.id).length)[0];
  if (!field) return;
  const action: Extract<Action, { type: "play" }> = {
    type: "play",
    card: gear.id,
    location: field.id,
  };
  const price = quote(action);
  const energy =
    owner.energy +
    permanents.filter((card) => card.ready && definition(card).kind === "rune").length;
  if (!price || price.energy > energy) return;
  let current = state;
  const path: { state: GameState; action: Action }[] = [];
  if (price.power > (owner.power.universal ?? 0) + (owner.power.body ?? 0)) {
    const spend: Action = { type: "activate", card: gold.id, ability: 0, costs: [[gold.id]] };
    const paid = probe(current, player, spend);
    if (!paid?.ok) return;
    path.push({ state: current, action: spend });
    current = paid.state;
  }
  const payment = preparePayment(current, player, { ...definition(gear).cost, ...price }, probe);
  if (payment && probe(payment.state, player, action)?.ok)
    return [...path, ...payment.path, { state: payment.state, action }];
}
