import { activatedAbilities } from "./abilities.ts";
import { preparePayment } from "./bot-review-tactics.ts";
import {
  base,
  board,
  definition,
  keyword,
  might,
  moveDestinations,
  other,
  standardMoveConnected,
  units,
  victoryScore,
} from "./queries.ts";
import type {
  Action,
  ActionResult,
  Battlefield,
  CardInstance,
  GameState,
  PlayerId,
} from "./types.ts";

type Quote = (
  action: Extract<Action, { type: "play" }>,
) => { energy: number; power: number } | undefined;

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

export function hasVexLegend(state: GameState, player: PlayerId) {
  return board(state, player).some(
    (card) => card.zone === "legend" && !card.createdBy && card.cardId === "unl-193-219",
  );
}

/** Charm can give an opponent's weaker unit a showdown against our sole holder.
 * Check whether a known Switcheroo is payable in the resulting response window. */
export function charmExposesHolder(
  before: GameState,
  after: GameState,
  player: PlayerId,
  action: Action,
  pass: (state: GameState) => GameState | undefined,
  play: (
    state: GameState,
    player: PlayerId,
    action: Extract<Action, { type: "play" }>,
  ) => GameState | undefined,
) {
  if (action.type !== "play" || before.cards[action.card]?.cardId !== "ogn-043-298") return false;
  const field = before.battlefields.find(
    (field) => field.id === action.destinations?.[0] && field.controller === player,
  );
  if (!field) return false;
  const enemy = other(player);
  const swap = before.players[enemy].hand.find((id) => before.cards[id]?.cardId === "sfd-145-221");
  const defenders = units(before, player, field.id);
  const invader = before.cards[action.targets?.[0]?.[0] ?? ""];
  if (
    !swap ||
    defenders.length !== 1 ||
    !invader ||
    invader.controller !== enemy ||
    might(before, defenders[0]!) <= might(before, invader)
  )
    return false;
  let response = after;
  for (let passes = 0; passes < 6; passes++) {
    if (response.prompt || response.winner) return false;
    if (
      response.showdown?.location === field.id &&
      !response.chain.length &&
      response.priority === enemy
    )
      break;
    const next = pass(response);
    if (!next) return false;
    response = next;
  }
  if (
    response.showdown?.location !== field.id ||
    response.chain.length ||
    response.priority !== enemy
  )
    return false;
  const cast = play(response, enemy, {
    type: "play",
    card: swap,
    location: base(enemy),
    targets: [[defenders[0]!.id], [invader.id]],
  });
  if (!cast) return false;
  const reply = pass(cast);
  if (!reply || reply.priority !== player) return false;
  return !reply.players[player].hand.some((id) => {
    const card = reply.cards[id];
    const behavior = definition(card).behavior;
    if (!behavior?.effects.some((effect) => effect.type === "counter")) return false;
    const target =
      behavior.targets?.[0]?.kind === "chain"
        ? reply.chain.find((item) => item.spell === swap)?.id
        : swap;
    return Boolean(
      target &&
      play(reply, player, { type: "play", card: id, location: base(player), targets: [[target]] }),
    );
  });
}

/** Develop the equipment or ability that can enable this turn's attack. */
export function vexDevelopmentPlan(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  if (
    state.phase !== "main" ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.turnPlayer !== player ||
    state.priority !== player
  )
    return;
  if (!hasVexLegend(state, player)) return;

  const firstAttacker = vexFirstAttacker(state, player, probe, quote);
  if (firstAttacker) return firstAttacker;

  const boots = vexBootsPlan(state, player, probe, quote);
  if (boots) return boots;

  // A ready carrier can attack now. Among otherwise equal copies, growing
  // a current defender protects a hold through the opponent's next turn.
  const carrier = units(state, player)
    .filter((unit) => unit.cardId === "ven-043-166" && !unit.empowered && !unit.stunned)
    .sort(
      (a, b) =>
        Number(b.ready) - Number(a.ready) ||
        Number(b.location !== base(player)) - Number(a.location !== base(player)),
    )[0];
  if (!carrier) return;
  const ability = activatedAbilities(state, carrier).find(
    ({ ability }) => ability.keyword === "empower",
  );
  const cost = ability?.ability.cost;
  const capacity =
    state.players[player].energy +
    board(state, player).filter((card) => card.ready && definition(card).kind === "rune").length;
  if (!ability || !cost || capacity < cost.energy) return;
  const payment = preparePayment(state, player, cost, probe);
  if (!payment) return;
  const action: Action = { type: "activate", card: carrier.id, ability: ability.id };
  if (probe(payment.state, player, action)?.ok)
    return [...payment.path, { state: payment.state, action }];
}

/** When the opponent scores first, develop a unit that can defeat a holder
 * on the next turn. A unit that only trades leaves the field empty. */
function vexFirstAttacker(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  if (units(state, player).length) return;
  const enemy = other(player);
  const fields = state.battlefields.filter((field) => field.controller === enemy);
  if (!fields.length) return;
  const defense = Math.min(
    ...fields.map((field) =>
      units(state, enemy, field.id).reduce(
        (sum, card) => sum + Math.max(1, might(state, card) + keyword(state, card, "shield")),
        0,
      ),
    ),
  );
  const owner = state.players[player];
  const capacity =
    owner.energy +
    board(state, player).filter((card) => card.ready && definition(card).kind === "rune").length;
  const cards = owner.hand.map((id) => state.cards[id]);
  const champion = owner.chosenChampion && state.cards[owner.chosenChampion];
  if (champion && champion.zone === "champion") cards.push(champion);
  const affordable = cards.filter(
    (card) => definition(card).kind === "unit" && definition(card).cost.energy <= capacity,
  );
  if (!affordable.some((card) => might(state, card) <= defense)) return;
  const attackers = affordable
    .filter((card) => might(state, card) + keyword(state, card, "assault") > defense)
    .sort(
      (a, b) =>
        definition(a).cost.energy - definition(b).cost.energy || might(state, b) - might(state, a),
    );
  for (const card of attackers.slice(0, 2)) {
    const action: Extract<Action, { type: "play" }> = {
      type: "play",
      card: card.id,
      location: base(player),
    };
    const cost = quote(action);
    if (!cost) continue;
    const payment = preparePayment(state, player, { ...definition(card).cost, ...cost }, probe);
    if (payment && probe(payment.state, player, action)?.ok)
      return [...payment.path, { state: payment.state, action }];
  }
}

/** Equip a stranded attacker to break a late hold or reach an empty field
 * while another friendly unit keeps the original battlefield. */
function vexBootsPlan(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  const enemy = other(player);
  const closing = state.players[enemy].points >= victoryScore(state) - 3;
  const gear = [
    ...board(state, player),
    ...state.players[player].hand.map((id) => state.cards[id]),
  ].find((card) => card.cardId === "sfd-133-221" && !card.attachedTo);
  if (!gear) return;
  const ready = units(state, player).filter((card) => card.ready && !card.stunned);
  for (const field of state.battlefields.filter(
    (field) => field.controller === enemy || !field.controller,
  )) {
    const open = !field.controller;
    if (open ? units(state, undefined, field.id).length > 0 : !closing) continue;
    const defenders = units(state, enemy, field.id);
    const strength = defenders.reduce(
      (sum, card) =>
        sum + Math.max(1, might(state, card) - card.damage + keyword(state, card, "shield")),
      0,
    );
    const eligible = ready.filter((card) => moveDestinations(state, card).includes(field.id));
    const carrier = eligible
      .filter(
        (card) =>
          !standardMoveConnected(state, card, field.id) &&
          (!open || units(state, player, card.location).length > 1),
      )
      .sort((a, b) => might(state, b) - might(state, a))[0];
    if (!carrier || (open && eligible.some((card) => standardMoveConnected(state, card, field.id))))
      continue;
    const reserve = eligible
      .filter((card) => standardMoveConnected(state, card, field.id))
      .reduce((sum, card) => sum + might(state, card) + keyword(state, card, "assault"), 0);
    if (
      reserve > strength ||
      reserve + might(state, carrier) + (definition(gear).mightBonus ?? 0) < strength
    )
      continue;

    const equip = activatedAbilities(state, gear).find(
      (option) => option.ability.keyword === "equip",
    );
    const action: Action | undefined =
      gear.zone === "hand"
        ? { type: "play", card: gear.id, location: base(player) }
        : equip && { type: "activate", card: gear.id, ability: equip.id, targets: [[carrier.id]] };
    if (!action) continue;
    const cost = action.type === "play" ? quote(action) : equip?.ability.cost;
    if (!cost) continue;
    const payment = preparePayment(
      state,
      player,
      { ...definition(gear).cost, ...cost },
      probe,
      true,
    );
    if (payment && probe(payment.state, player, action)?.ok)
      return [...payment.path, { state: payment.state, action }];
  }
}

/** A second unit on a safe field can be too far from the next conquest.
 * Value an attacking reserve once it has at least three actual Might. */
export function vexReserveValue(
  state: GameState,
  player: PlayerId,
  army: CardInstance[],
  held: Battlefield,
) {
  if (held.contested) return 0;
  const targets = state.battlefields.filter(
    (field) => field.id !== held.id && field.controller === other(player),
  );
  if (!targets.length) return 0;
  const enemy = units(state, other(player));
  const threat = enemy
    .filter((card) => card.location !== held.id && standardMoveConnected(state, card, held.id))
    .reduce((sum, card) => sum + might(state, card) + keyword(state, card, "assault"), 0);
  const defense = army
    .filter((card) => card.location === held.id)
    .reduce(
      (sum, card) => sum + might(state, card) + keyword(state, card, "shield") - card.damage,
      0,
    );
  if (defense <= threat) return 0;
  const attack = army
    .filter((card) => card.location === base(player) && !keyword(state, card, "temporary"))
    .reduce((sum, card) => sum + might(state, card) + keyword(state, card, "assault"), 0);
  if (attack < 3) return 0;
  const need = Math.min(
    ...targets.map(
      (field) =>
        1 +
        enemy
          .filter((card) => card.location === field.id)
          .reduce((sum, card) => sum + Math.max(1, might(state, card)), 0),
    ),
  );
  return 4 + 2 * Math.min(attack, need + 2);
}
