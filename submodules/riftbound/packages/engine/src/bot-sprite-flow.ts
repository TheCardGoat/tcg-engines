import { candidateActions } from "./actions.ts";
import { preparePayment, reviewTurnBoundary } from "./bot-review-tactics.ts";
import {
  base,
  board,
  definition,
  keyword,
  might,
  moveDestinations,
  other,
  standardMoveConnected,
  trashPlayOptions,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Play = Extract<Action, { type: "play" }>;
type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Quote = (state: GameState, action: Play) => { energy: number; power: number } | undefined;

const sprites = new Set(["ogn-274-298", "unl-t07"]);
const shroudId = "ven-031-166";
const bloomId = "rad-035-167";
const preparationsId = "rad-032-167";

/** A legal move or payment probe is needed only for these last-hold positions. */
export function spriteFlowPosition(state: GameState, player: PlayerId) {
  const enemy = other(player);
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.priority !== player ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.suspendedAction ||
    state.players[enemy].points < victoryScore(state) - 1
  )
    return;
  const held = state.battlefields.filter((field) => field.controller === enemy);
  if (held.length !== 1 || held[0]!.contested) return;
  const field = held[0]!.id;
  const defenders = units(state, enemy, field);
  if (defenders.length !== 1) return;
  const attackers = units(state, player).filter(
    (card) =>
      card.ready &&
      !card.stunned &&
      standardMoveConnected(state, card, field) &&
      moveDestinations(state, card).includes(field),
  );
  const sprite = attackers[0];
  if (
    attackers.length !== 1 ||
    !sprite ||
    !sprites.has(sprite.cardId) ||
    !board(state, player).some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "unl-189-219",
    )
  )
    return;

  const owner = state.players[player];
  const find = (ids: string[], cardId: string) =>
    ids.find((id) => state.cards[id]?.cardId === cardId);
  const shroud =
    find(owner.hand, shroudId) ??
    owner.trash.find(
      (id) =>
        state.cards[id]?.cardId === shroudId &&
        trashPlayOptions(state, player, state.cards[id]!).length,
    );
  if (!shroud && !sprite.enemyUntargetableThisTurn) return;
  const bloom = find(owner.hand, bloomId);
  const preparation = find(owner.hand, preparationsId);
  const defender = defenders[0]!;
  const defendMight = might(state, defender) + keyword(state, defender, "shield");
  const shroudMight = shroud ? (state.cards[shroud]!.zone === "hand" ? 2 : 1) : 0;
  if (might(state, sprite) + shroudMight + (bloom ? 3 : 0) + (preparation ? 2 : 0) <= defendMight)
    return;
  return { enemy, field, defender, sprite, defendMight, shroud, bloom, preparation };
}

/** Fund the protection and check combat and the next scoring step with native commands. */
export function lilliaSpriteFlow(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  const opening = spriteFlowPosition(state, player);
  if (!opening) return;
  const { enemy, field, defender, sprite, defendMight, shroud, bloom, preparation } = opening;
  const attacker = sprite.id;
  if (reviewTurnBoundary(state, player, probe, true)?.winner !== enemy) return;

  let current = state;
  const first: { state: GameState; action: Action }[] = [];
  function step(action: Action) {
    const actor = current.prompt?.player ?? current.priority;
    const next = probe(current, actor, action);
    if (!next?.ok) return false;
    current = next.state;
    return true;
  }
  function settle() {
    while (!current.winner && (current.prompt || current.chain.length)) {
      const prompt = current.prompt;
      const action =
        prompt?.type === "targets" &&
        prompt.trigger.source.cardId === bloomId &&
        prompt.candidates[0]?.includes(attacker)
          ? { type: "chooseTargets" as const, targets: [[attacker]] }
          : prompt
            ? candidateActions(current, prompt.player).next().value
            : { type: "pass" as const };
      if (!action || !step(action)) return false;
    }
    return true;
  }
  function play(action: Play) {
    const card = current.cards[action.card]!;
    const price = quote(current, action);
    if (!price) return false;
    const payment = preparePayment(current, player, { ...definition(card).cost, ...price }, probe);
    if (!payment) return false;
    current = payment.state;
    if (!first.length) first.push(...payment.path, { state: current, action });
    return step(action) && settle();
  }
  if (
    bloom &&
    might(current, sprite) <= defendMight &&
    !play({ type: "play", card: bloom, location: base(player) })
  )
    return;
  if (shroud) {
    const cast: Play = {
      type: "play",
      card: shroud,
      targets: [[sprite.id]],
      location: base(player),
    };
    if (current.cards[shroud]!.zone === "hand" && !play(cast)) return;
    if (
      current.cards[shroud]!.zone === "trash" &&
      might(current, current.cards[sprite.id]!) <= defendMight
    ) {
      const flow = trashPlayOptions(current, player, current.cards[shroud]!).findIndex(
        (option) => option.banishAfter,
      );
      if (flow < 0 || !play({ ...cast, trashOption: flow })) return;
    }
  }
  const attack: Action = { type: "move", cards: [sprite.id], destination: field };
  if (!first.length) first.push({ state: current, action: attack });
  if (!step(attack)) return;
  if (
    current.showdown &&
    current.priority === player &&
    might(current, current.cards[sprite.id]!) <= might(current, current.cards[defender.id]!)
  ) {
    if (
      !preparation ||
      !play({
        type: "play",
        card: preparation,
        location: base(player),
        targets: [[sprite.id], []],
        showOff: [[]],
      })
    )
      return;
  }
  while (!current.winner && (current.showdown || current.prompt || current.chain.length)) {
    const action = current.prompt
      ? candidateActions(current, current.prompt.player).next().value
      : { type: "pass" as const };
    if (!action || !step(action)) return;
  }
  if (
    current.battlefields.find((item) => item.id === field)?.controller !== player ||
    current.cards[sprite.id]?.zone !== "board" ||
    current.cards[sprite.id]?.location !== field
  )
    return;
  if (current.winner === player) return first;
  const next = reviewTurnBoundary(current, player, probe, true);
  if (next && next.winner !== enemy) return first;
}
