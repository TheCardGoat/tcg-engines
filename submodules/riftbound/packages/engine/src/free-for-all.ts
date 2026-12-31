import { hasAnyCardKind } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { battlefieldScoreAward, battlefieldVictoryScore } from "./battlefield-scoring.ts";
import {
  attemptMultiplayerDraw,
  dealOpeningHand,
  exchangeOpeningCards,
  multiplayerTurnResources,
  spendReadyRuneEnergy,
  payMultiplayerUnitPower,
  recycleRunePower,
  openingRuneDeck,
} from "./multiplayer-opening.ts";
import type { MainZones, RuneSlot, RuneZones } from "./multiplayer-opening.ts";
import { random } from "./random.ts";
import { multiplayerCombatDefeats } from "./multiplayer-combat.ts";
import { deckIssues } from "./setup.ts";
import type { DeckList } from "./types.ts";

interface FreeForAllPlayer {
  legend: string;
  champion: string;
  /** Older saves predate champion-zone play and still have their chosen copy. */
  championPlayed?: boolean;
  cards: MainZones;
  runes: RuneZones;
  energy?: number;
  points: number;
  turns: number;
  scored: number[];
}
interface FreeForAllSpell {
  /** Older saved chains omit the spell kind. */
  kind?: "spell";
  controller: number;
  cardId: string;
  targets: number[];
}
interface RavenbloomDefendChainItem {
  kind: "ravenbloomDefend";
  controller: number;
  cardId: string;
}
interface DuneDrakeAttackChainItem {
  kind: "duneDrakeAttack";
  controller: number;
  cardId: string;
  unit: number;
}
interface VolibearMoveChainItem {
  kind: "volibearMove";
  controller: number;
  cardId: string;
}
type FreeForAllChainItem =
  | FreeForAllSpell
  | RavenbloomDefendChainItem
  | DuneDrakeAttackChainItem
  | VolibearMoveChainItem;
interface FreeForAllChain {
  items: FreeForAllChainItem[];
  priority: number;
  passes: number;
  vacated?: number[];
}
interface FreeForAllBoard {
  lastReveal?: { player: number; cardId: string };
  lastUnitId?: number;
  lastCombat?: { field: number; attacker: number; defender: number; winner: number | null };
  units?: {
    id: number;
    cardId: string;
    controller: number;
    field: number | null;
    ready: boolean;
    mightThisTurn?: number;
  }[];
  mode: "skirmish" | "war";
  rng: number;
  firstPlayer: number;
  turnOrder: number[];
  players: FreeForAllPlayer[];
  battlefields: { owner: number; cardId: string; controller: number | null }[];
}
export type FreeForAllState = FreeForAllBoard &
  (
    | { phase: "mulligan"; seat: number }
    | { phase: "playing"; seat: number }
    | { phase: "neutralChain"; seat: number; chain: FreeForAllChain; stagedField?: number }
    | {
        phase: "showdown";
        seat: number;
        field: number;
        contender: number;
        focus: number;
        focusPasses?: number;
        tracked?: boolean;
        defender?: number;
        chain?: FreeForAllChain;
      }
    | {
        phase: "combatDamage";
        seat: number;
        field: number;
        attacker: number;
        defender: number;
        attackerDefeats?: number[];
      }
    | {
        phase: "combatRecall";
        seat: number;
        field: number;
        attacker: number;
        defender: number;
        defeats: number[];
        pending: number[];
      }
    | {
        phase: "burnout";
        seat: number;
        drawingPlayer: number;
        consecutive: number;
        movement?: { field: number; chain?: FreeForAllChain };
      }
    | { phase: "finished"; winner: number }
  );
type Playing = Extract<FreeForAllState, { phase: "playing" }>;

function replacePlayer(state: FreeForAllBoard, seat: number, updated: FreeForAllPlayer) {
  return state.players.map((player, index) => (index === seat ? updated : player));
}

function checkSeat(state: FreeForAllBoard, seat: number) {
  if (!Number.isInteger(seat) || !state.players[seat]) throw new Error("Unknown free-for-all seat");
}

/** 489–490. Decks are supplied in clockwise seat order. A supplied first seat represents an agreed fair draw. */
export function createFreeForAll(
  decks: readonly DeckList[],
  seed: number,
  firstSeat?: number,
): FreeForAllState {
  if (decks.length !== 3 && decks.length !== 4)
    throw new Error("Skirmish requires three seats and War requires four");
  const rng = { rng: seed >>> 0 || 0x9e3779b9 };
  const firstPlayer = firstSeat ?? Math.floor(random(rng) * decks.length);
  if (!Number.isInteger(firstPlayer) || firstPlayer < 0 || firstPlayer >= decks.length)
    throw new Error("Unknown first seat");
  const turnOrder = Array.from(
    { length: decks.length },
    (_, index) => (firstPlayer + index) % decks.length,
  );
  const players = decks.map((deck, seat) => {
    const issues = deckIssues(deck, true);
    if (issues.length) throw new Error(`Seat ${seat}: ${issues.join("; ")}`);
    return {
      legend: deck.legend,
      champion: deck.champion,
      cards: dealOpeningHand(rng, deck.main),
      runes: openingRuneDeck(rng, deck.runes),
      points: 0,
      turns: 0,
      scored: [],
    };
  });
  const owners = decks.length === 4 ? turnOrder.slice(1) : turnOrder;
  const battlefields = owners.map((owner) => {
    const fields = decks[owner].battlefields;
    return { owner, cardId: fields[Math.floor(random(rng) * fields.length)], controller: null };
  });
  return {
    mode: decks.length === 4 ? "war" : "skirmish",
    ...rng,
    turnOrder,
    firstPlayer,
    players,
    battlefields,
    phase: "mulligan",
    seat: firstPlayer,
  };
}

export function mulliganFreeForAllHand(
  state: FreeForAllState,
  seat: number,
  slots: readonly number[],
): FreeForAllState {
  if (state.phase !== "mulligan" || seat !== state.seat)
    throw new Error("Not this seat's mulligan");
  const rng = { rng: state.rng };
  const player = state.players[seat];
  const hands = replacePlayer(state, seat, {
    ...player,
    cards: exchangeOpeningCards(rng, player.cards, slots),
  });
  const next = { ...state, players: hands, ...rng };
  const pending = state.turnOrder[state.turnOrder.indexOf(seat) + 1];
  return pending === undefined
    ? beginTurn({ ...next, phase: "playing", seat: state.firstPlayer })
    : { ...next, seat: pending };
}

function wins(state: FreeForAllBoard, seat: number): boolean {
  const points = state.players[seat].points;
  return (
    points >= battlefieldVictoryScore(8, state.battlefields) &&
    state.players.every((other, i) => i === seat || points > other.points)
  );
}

function draw(state: Playing, seat: number, consecutive = 0): FreeForAllState {
  const player = state.players[seat];
  const rng = { rng: state.rng };
  const transfer = attemptMultiplayerDraw(rng, player.cards);
  const next = {
    ...state,
    ...rng,
    players: replacePlayer(state, seat, { ...player, cards: transfer.zones }),
  };
  return transfer.burnout
    ? { ...next, phase: "burnout", drawingPlayer: seat, consecutive: consecutive + 1 }
    : next;
}

export function chooseFreeForAllBurnoutOpponent(
  state: FreeForAllState,
  seat: number,
  opponent: number,
): FreeForAllState {
  if (state.phase !== "burnout" || seat !== state.drawingPlayer)
    throw new Error("No burnout choice for that seat");
  checkSeat(state, opponent);
  if (seat === opponent) throw new Error("Choose an opponent");
  const player = state.players[opponent];
  const { drawingPlayer, consecutive, movement, ...board } = state;
  const next: Playing = {
    ...board,
    phase: "playing",
    players: replacePlayer(state, opponent, { ...player, points: player.points + 1 }),
  };
  if (consecutive > 1 && wins(next, opponent))
    return { ...next, phase: "finished", winner: opponent };
  const resumed = draw(next, drawingPlayer, consecutive);
  if (resumed.phase === "playing" && wins(resumed, opponent))
    return { ...resumed, phase: "finished", winner: opponent };
  if (movement && resumed.phase === "burnout") return { ...resumed, movement };
  if (movement && resumed.phase === "playing")
    return resumeFieldMovement(resumed, movement.field, movement.chain);
  return resumed;
}

function score(
  state: Playing,
  seat: number,
  field: number,
  method: "conquer" | "hold",
): FreeForAllState {
  const player = state.players[seat];
  if (player.scored.includes(field)) return state;
  if (
    getGameplayCard(state.battlefields[field].cardId).behavior?.passive === "thirdTurnScoring" &&
    player.turns < 3
  )
    return state;
  const scored = [...player.scored, field];
  const award = battlefieldScoreAward(
    method,
    player.points,
    battlefieldVictoryScore(8, state.battlefields),
    scored.length === state.battlefields.length,
  );
  const points = player.points + (award === "point" ? 1 : 0);
  const next = { ...state, players: replacePlayer(state, seat, { ...player, scored, points }) };
  if (award === "draw") return draw(next, seat);
  return wins(next, seat) ? { ...next, phase: "finished", winner: seat } : next;
}

/** Called after a control change is established, including after a combat cleanup. */
export function resolveFreeForAllControl(
  state: FreeForAllState,
  field: number,
  controller: number | null,
): FreeForAllState {
  if (state.phase !== "playing") throw new Error("Free-for-all play is not open");
  if (!Number.isInteger(field) || !state.battlefields[field])
    throw new Error("Unknown battlefield");
  if (controller !== null) checkSeat(state, controller);
  if (state.battlefields[field].controller === controller) return state;
  const next = {
    ...state,
    battlefields: state.battlefields.map((b, i) => (i === field ? { ...b, controller } : b)),
  };
  return controller === null ? next : score(next, controller, field, "conquer");
}

/** Core 344.2 and 345. Enter after one player's units contest an uncontrolled field. */
export function startFreeForAllNoncombatShowdown(
  state: FreeForAllState,
  field: number,
  contender: number,
): Extract<FreeForAllState, { phase: "showdown" }> {
  if (state.phase !== "playing") throw new Error("Free-for-all play is not open");
  checkSeat(state, contender);
  if (!Number.isInteger(field) || !state.battlefields[field])
    throw new Error("Unknown battlefield");
  if (state.battlefields[field].controller !== null)
    throw new Error("Expected an uncontrolled battlefield");
  return { ...state, phase: "showdown", field, contender, focus: contender };
}

function nextSeat(state: FreeForAllBoard, seat: number) {
  return state.turnOrder[(state.turnOrder.indexOf(seat) + 1) % state.turnOrder.length];
}

function payEnergy(player: FreeForAllPlayer, slots: readonly number[], cost: number) {
  const pooled = cost - slots.length;
  if (pooled < 0 || pooled > (player.energy ?? 0))
    throw new Error("Choose ready runes to pay the Energy cost");
  return {
    energy: (player.energy ?? 0) - pooled,
    runes: spendReadyRuneEnergy(player.runes, slots, cost - pooled),
  };
}

export function playFreeForAllSpiderling(
  state: FreeForAllState,
  seat: number,
  slot: number,
  runes: readonly number[],
): FreeForAllState {
  if (state.players[seat]?.cards.hand[slot] !== "ven-097-166")
    throw new Error("Choose Spiderling from hand");
  return playFreeForAllUnit(state, seat, slot, runes);
}

export function playFreeForAllUnit(
  state: FreeForAllState,
  seat: number,
  slot: number | "champion",
  runes: readonly number[],
  options: {
    field?: number;
    /** Slots after Energy runes have exhausted. */ power?: readonly RuneSlot[];
  } = {},
): FreeForAllState {
  if (state.phase !== "playing" || state.seat !== seat) throw new Error("Play on your open turn");
  const player = state.players[seat];
  if (slot === "champion" && player.championPlayed) throw new Error("The champion zone is empty");
  if (slot !== "champion" && !Number.isInteger(slot)) throw new Error("Choose a hand slot");
  const cardId = slot === "champion" ? player.champion : player.cards.hand[slot];
  if (
    cardId !== "ven-097-166" &&
    cardId !== "ogn-131-298" &&
    cardId !== "ogs-007-024" &&
    !isVolibear(cardId)
  )
    throw new Error("Choose a supported free-for-all unit");
  const field = options.field ?? null;
  if (
    field !== null &&
    (!Number.isInteger(field) || state.battlefields[field]?.controller !== seat)
  )
    throw new Error("Choose your base or a battlefield you control");
  if (
    field !== null &&
    (getGameplayCard(state.battlefields[field].cardId).behavior?.passive ===
      "forbidUnitPlaysHere" ||
      state.units?.some(
        (u) =>
          u.controller !== seat &&
          u.field !== null &&
          getGameplayCard(u.cardId).behavior?.passive === "warden",
      ))
  )
    throw new Error("Units cannot be played at this battlefield");
  const cost = getGameplayCard(cardId).cost;
  const paid = payEnergy(player, runes, cost.energy);
  const remainingRunes = payMultiplayerUnitPower(paid.runes, options.power ?? [], cardId);
  const updated = {
    ...player,
    energy: paid.energy,
    runes: remainingRunes,
    ...(slot === "champion"
      ? { championPlayed: true }
      : { cards: { ...player.cards, hand: player.cards.hand.filter((_, i) => i !== slot) } }),
  };
  const units = state.units ?? [];
  const id = (state.lastUnitId ?? units.at(-1)?.id ?? 0) + 1;
  return {
    ...state,
    lastUnitId: id,
    players: replacePlayer(state, seat, updated),
    units: [...units, { id, controller: seat, cardId, ready: false, field }],
  };
}

function isVolibear(cardId: string) {
  return cardId === "ogn-158-298" || cardId === "ogn-158a-298";
}

/** Standard movement from base contests a vacant field or challenges its defender. */
export function contestFreeForAllField(
  state: FreeForAllState,
  seat: number,
  ids: readonly number[],
  field: number,
): FreeForAllState {
  if (state.phase !== "playing" || state.seat !== seat) throw new Error("Move on your open turn");
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) =>
      state.units?.some((u) => u.id === id && u.controller === seat && u.ready && u.field === null),
    )
  )
    throw new Error("Choose distinct ready units in your base");
  const battlefield = state.battlefields[field];
  if (!Number.isInteger(field) || !battlefield) throw new Error("Unknown battlefield");
  const defender = battlefield.controller;
  if (defender === seat) throw new Error("Your battlefield cannot be contested by you");
  if (
    defender !== null &&
    !state.units?.some((u) => u.field === field && u.controller === defender)
  )
    throw new Error("A combat showdown requires the defending units");
  const moved: Playing = {
    ...state,
    units: state.units!.map((u) => (ids.includes(u.id) ? { ...u, field, ready: false } : u)),
  };
  const triggers: VolibearMoveChainItem[] = [];
  for (
    let controller = nextSeat(state, seat);
    controller !== seat;
    controller = nextSeat(state, controller)
  ) {
    for (const unit of moved.units ?? []) {
      if (unit.controller === controller && unit.field !== field && isVolibear(unit.cardId))
        triggers.push({ kind: "volibearMove", controller, cardId: unit.cardId });
    }
  }
  const top = triggers.at(-1);
  return resumeFieldMovement(
    moved,
    field,
    top && { items: triggers, priority: top.controller, passes: 0 },
  );
}

function resumeFieldMovement(
  state: Playing,
  field: number,
  chain?: FreeForAllChain,
): FreeForAllState {
  if (chain) return { ...state, phase: "neutralChain", chain, stagedField: field };
  const seat = state.seat;
  const attackers = state.units?.filter((u) => u.controller === seat && u.field === field) ?? [];
  if (!attackers.length) return state;
  const battlefield = state.battlefields[field];
  const defender = battlefield.controller;
  // Threshold's Add trigger resolves immediately, before anyone receives focus.
  const combatEnergy = defender !== null && battlefield.cardId === "ven-166-166";
  const initial: FreeForAllChainItem[] = [];
  if (defender !== null) {
    for (const unit of attackers) {
      if (unit.cardId === "ogn-131-298")
        initial.push({
          kind: "duneDrakeAttack",
          controller: seat,
          unit: unit.id,
          cardId: unit.cardId,
        });
    }
    if (battlefield.cardId === "sfd-215-221")
      initial.push({ kind: "ravenbloomDefend", controller: defender, cardId: battlefield.cardId });
  }
  return {
    ...state,
    phase: "showdown",
    field,
    contender: seat,
    focus: seat,
    defender: defender ?? undefined,
    players: combatEnergy
      ? state.players.map((player, i) =>
          i === seat || i === defender ? { ...player, energy: (player.energy ?? 0) + 1 } : player,
        )
      : state.players,
    ...(initial.length && {
      chain: { items: initial, priority: initial[initial.length - 1].controller, passes: 0 },
    }),
    tracked: true,
  };
}

export function playFreeForAllShowdownSpell(
  state: FreeForAllState,
  seat: number,
  slot: number,
  targets: readonly number[],
  runes: readonly number[],
): FreeForAllState {
  if (state.phase !== "showdown") throw new Error("Seat lacks priority");
  return playFreeForAllSpell(state, seat, slot, targets, runes);
}

export function playFreeForAllSpell(
  state: FreeForAllState,
  seat: number,
  slot: number,
  targets: readonly number[],
  runes: readonly number[],
): FreeForAllState {
  if (state.phase !== "playing" && state.phase !== "showdown" && state.phase !== "neutralChain")
    throw new Error("Seat lacks priority");
  const chain = state.phase === "playing" ? undefined : state.chain;
  const priority = chain?.priority ?? (state.phase === "showdown" ? state.focus : state.seat);
  if (priority !== seat) throw new Error("Seat lacks priority");
  const player = state.players[seat],
    cardId = player.cards.hand[slot];
  if (!Number.isInteger(slot) || (cardId !== "ogn-168-298" && cardId !== "ogs-011-024"))
    throw new Error("Choose Fight or Flight or Flash from hand");
  const card = getGameplayCard(cardId),
    filter = card.behavior!.targets![0];
  if (chain && card.behavior!.timing !== "reaction") throw new Error("Only a Reaction can respond");
  if (
    targets.length < (filter.min ?? 1) ||
    targets.length > (typeof filter.max === "number" ? filter.max : 1) ||
    new Set(targets).size !== targets.length ||
    targets.some(
      (id) =>
        !state.units?.some(
          (u) =>
            u.id === id &&
            u.field !== null &&
            (filter.relation !== "friendly" || u.controller === seat),
        ),
    )
  )
    throw new Error("Choose legal battlefield units");
  const updated = {
    ...player,
    ...payEnergy(player, runes, card.cost.energy),
    cards: { ...player.cards, hand: player.cards.hand.filter((_, i) => i !== slot) },
  };
  const players = replacePlayer(state, seat, updated);
  const nextChain: FreeForAllChain = {
    priority: seat,
    passes: 0,
    vacated: chain?.vacated,
    items: [
      ...(chain?.items ?? []),
      { kind: "spell", controller: seat, cardId, targets: [...targets] },
    ],
  };
  return state.phase === "showdown"
    ? { ...state, players, focusPasses: 0, chain: nextChain }
    : { ...state, phase: "neutralChain", players, chain: nextChain };
}

export function passFreeForAllChainPriority(state: FreeForAllState, seat: number): FreeForAllState {
  if (
    (state.phase !== "showdown" && state.phase !== "neutralChain") ||
    !state.chain ||
    state.chain.priority !== seat
  )
    throw new Error("Seat lacks chain priority");
  const { chain } = state;
  if (chain.passes + 1 < state.turnOrder.length)
    return {
      ...state,
      chain: { ...chain, passes: chain.passes + 1, priority: nextSeat(state, seat) },
    };
  const item = chain.items[chain.items.length - 1],
    player = state.players[item.controller];
  const vacated = new Set(chain.vacated);
  let units = state.units;
  let players = state.players;
  let lastReveal = state.lastReveal;
  if (item.kind === "volibearMove") {
    if (state.phase !== "neutralChain" || state.stagedField === undefined)
      throw Error("Expected pending field movement");
    const { chain: previous, stagedField, ...board } = state;
    const items = previous.items.slice(0, -1);
    const top = items.at(-1);
    const remaining = top && { ...previous, items, passes: 0, priority: top.controller };
    const battlefields = top
      ? board.battlefields
      : board.battlefields.map((b, i) =>
          vacated.has(i) &&
          !board.units?.some((u) => u.field === i && u.controller === b.controller)
            ? { ...b, controller: null }
            : b,
        );
    const result = draw({ ...board, battlefields, phase: "playing" }, item.controller);
    if (result.phase === "burnout")
      return { ...result, movement: { field: stagedField, chain: remaining } };
    if (result.phase !== "playing") return result;
    return resumeFieldMovement(result, stagedField, remaining);
  }
  if (item.kind === "ravenbloomDefend") {
    const [revealed, ...rest] = player.cards.deck;
    if (revealed) {
      lastReveal = { player: item.controller, cardId: revealed };
      const spell = hasAnyCardKind(getGameplayCard(revealed), ["spell"]);
      players = replacePlayer(state, item.controller, {
        ...player,
        cards: {
          ...player.cards,
          deck: spell ? rest : [...rest, revealed],
          hand: spell ? [...player.cards.hand, revealed] : player.cards.hand,
        },
      });
    }
  } else if (item.kind === "duneDrakeAttack") {
    const source = units?.find((unit) => unit.id === item.unit);
    if (
      source &&
      source.field !== null &&
      units?.some(
        (unit) =>
          unit.field === source.field && unit.controller !== source.controller && unit.ready,
      )
    )
      units = units.map((unit) =>
        unit.id === source.id ? { ...unit, mightThisTurn: (unit.mightThisTurn ?? 0) + 2 } : unit,
      );
  } else {
    units = state.units?.map((u) => {
      if (
        !item.targets.includes(u.id) ||
        u.field === null ||
        (item.cardId === "ogs-011-024" && u.controller !== item.controller)
      )
        return u;
      if (getGameplayCard(state.battlefields[u.field].cardId).behavior?.passive === "lair")
        return u;
      vacated.add(u.field);
      return { ...u, field: null };
    });
    players = replacePlayer(state, item.controller, {
      ...player,
      cards: { ...player.cards, trash: [...player.cards.trash, item.cardId] },
    });
  }
  const items = chain.items.slice(0, -1),
    top = items.at(-1);
  if (top)
    return {
      ...state,
      lastReveal,
      units,
      players,
      chain: { items, priority: top.controller, passes: 0, vacated: [...vacated] },
    };
  const battlefields = state.battlefields.map((b, i) =>
    (state.phase !== "showdown" || i !== state.field) &&
    vacated.has(i) &&
    !units?.some((u) => u.field === i && u.controller === b.controller)
      ? { ...b, controller: null }
      : b,
  );
  if (state.phase === "showdown")
    return {
      ...state,
      lastReveal,
      units,
      players,
      battlefields,
      chain: undefined,
      focus: item.kind === "spell" || !item.kind ? nextSeat(state, state.focus) : state.focus,
    };
  const { chain: closed, ...board } = state;
  return { ...board, phase: "playing", units, players, battlefields };
}

/** Core 347–348. Only consecutive passes of open showdown focus count toward closing. */
export function passFreeForAllShowdownFocus(state: FreeForAllState, seat: number): FreeForAllState {
  if (state.phase !== "showdown" || state.chain || state.focus !== seat)
    throw new Error("Seat lacks open focus");
  const { field, contender, focus, focusPasses, tracked, chain, defender, ...board } = state;
  // Older saves tracked only focus and contender in uninterrupted showdowns.
  const previous =
    focusPasses ??
    (state.turnOrder.indexOf(focus) - state.turnOrder.indexOf(contender) + state.turnOrder.length) %
      state.turnOrder.length;
  if (previous + 1 < state.turnOrder.length)
    return { ...state, focusPasses: previous + 1, focus: nextSeat(state, seat) };
  const open = { ...board, phase: "playing" as const };
  if (defender !== undefined) {
    const combat = {
      ...board,
      phase: "combatDamage" as const,
      field,
      attacker: contender,
      defender,
    };
    const present = new Set(state.units?.filter((u) => u.field === field).map((u) => u.controller));
    if (present.has(contender) && present.has(defender)) return combat;
    return finishFreeForAllCombat(combat, []);
  }
  return tracked && !state.units?.some((u) => u.controller === contender && u.field === field)
    ? open
    : resolveFreeForAllControl(open, field, contender);
}

type DamageStep = Extract<FreeForAllState, { phase: "combatDamage" }>;

/** Only the two combatants assign. Use the native damage preview for Might, order and lethal thresholds. */
export function assignFreeForAllCombatDamage(
  state: FreeForAllState,
  seat: number,
  order: readonly number[],
): FreeForAllState {
  if (
    state.phase !== "combatDamage" ||
    seat !== (state.attackerDefeats ? state.defender : state.attacker)
  )
    throw new Error("No damage assignment for this seat");
  const defeated = multiplayerCombatDefeats(
    state.rng,
    state.field,
    state.battlefields[state.field].cardId,
    state.attacker,
    state.defender,
    [state.players[state.attacker].legend, state.players[state.defender].legend],
    state.units ?? [],
    seat,
    order,
  );
  if (!state.attackerDefeats) return { ...state, attackerDefeats: defeated };
  const defeats = [...state.attackerDefeats, ...defeated];
  const cost = getGameplayCard(state.battlefields[state.field].cardId).behavior
    ?.battlefieldDeathRecall?.cost;
  if (cost) {
    const pending = defeats.filter((id) => {
      const unit = state.units!.find((u) => u.id === id)!;
      const runes = state.players[unit.controller].runes;
      return runes.ready.length + (runes.exhausted?.length ?? 0) >= cost.power;
    });
    if (pending.length) {
      const { attackerDefeats, ...board } = state;
      return { ...board, phase: "combatRecall", defeats, pending };
    }
  }
  return finishFreeForAllCombat(state, defeats);
}

/** Altar of Blood. Each controller can save a lethal unit using their own runes. */
export function chooseFreeForAllCombatRecall(
  state: FreeForAllState,
  seat: number,
  id: number,
  payment?: readonly { zone: "ready" | "exhausted"; slot: number }[],
): FreeForAllState {
  if (state.phase !== "combatRecall") throw new Error("No combat recall is pending");
  const unit = state.units?.find((u) => u.id === id);
  if (!unit || unit.controller !== seat || !state.pending.includes(id))
    throw new Error("Choose your own pending unit");
  const decidingSeat = [
    ...state.turnOrder.slice(state.turnOrder.indexOf(state.seat)),
    ...state.turnOrder.slice(0, state.turnOrder.indexOf(state.seat)),
  ].find((s) => state.units?.some((u) => u.controller === s && state.pending.includes(u.id)));
  if (seat !== decidingSeat) throw new Error("Resolve combat replacements in turn order");
  const player = state.players[seat],
    runes = player.runes;
  let next = state;
  const cost = getGameplayCard(state.battlefields[state.field].cardId).behavior!
    .battlefieldDeathRecall!.cost;
  if (payment) {
    next = {
      ...state,
      defeats: state.defeats.filter((dead) => dead !== id),
      units: state.units!.map((u) => (u.id === id ? { ...u, field: null, ready: false } : u)),
      players: replacePlayer(state, seat, {
        ...player,
        runes: recycleRunePower(runes, payment, cost.power),
      }),
    };
  }
  const remainingRunes = next.players[seat].runes;
  const canSaveAnother =
    remainingRunes.ready.length + (remainingRunes.exhausted?.length ?? 0) >= cost.power;
  const pending = next.pending.filter(
    (other) =>
      other !== id &&
      (canSaveAnother || !next.units?.some((u) => u.id === other && u.controller === seat)),
  );
  if (pending.length) return { ...next, pending };
  const { pending: _pending, defeats, ...board } = next;
  return finishFreeForAllCombat({ ...board, phase: "combatDamage" }, defeats);
}

function finishFreeForAllCombat(state: DamageStep, defeats: readonly number[]): FreeForAllState {
  const { field, attacker, defender, attackerDefeats, ...board } = state;
  const defeated = new Set(defeats);
  const survivors = (state.units ?? []).filter((u) => !defeated.has(u.id));
  const present = new Set(survivors.filter((u) => u.field === field).map((u) => u.controller));
  const controller = present.has(defender) ? defender : present.has(attacker) ? attacker : null;
  const winner = present.size === 1 ? controller : null;
  const open: Playing = {
    ...board,
    phase: "playing",
    lastCombat: { field, attacker, defender, winner },
    units: survivors.map((u) =>
      u.field === field && u.controller === attacker && present.has(defender)
        ? { ...u, field: null }
        : u,
    ),
    players: state.players.map((p, seat) => ({
      ...p,
      cards: {
        ...p.cards,
        trash: [
          ...p.cards.trash,
          ...(state.units ?? [])
            .filter((u) => u.controller === seat && defeated.has(u.id))
            .map((u) => u.cardId),
        ],
      },
    })),
  };
  return resolveFreeForAllControl(open, field, controller);
}

function beginTurn(state: Playing): FreeForAllState {
  const seat = state.seat;
  let next: FreeForAllState = {
    ...state,
    units: state.units?.map(({ mightThisTurn, ...unit }) =>
      unit.controller === seat ? { ...unit, ready: true } : unit,
    ),
    players: state.players.map((player, i) => ({
      ...player,
      scored: [],
      energy: 0,
      turns: player.turns + (i === seat ? 1 : 0),
    })),
  };
  for (const [index, field] of state.battlefields.entries()) {
    if (field.controller === seat && next.phase === "playing")
      next = score(next, seat, index, "hold");
  }
  if (next.phase !== "playing") return next;
  const player = next.players[seat];
  const resources = multiplayerTurnResources(
    { deck: player.runes.deck, ready: [...player.runes.ready, ...(player.runes.exhausted ?? [])] },
    player.turns === 1,
    seat === state.firstPlayer,
    seat === state.turnOrder.at(-1),
  );
  const active = {
    ...next,
    players: replacePlayer(next, seat, { ...player, runes: resources.runes }),
  };
  return resources.draw ? draw(active, seat) : active;
}

export function endFreeForAllTurn(state: FreeForAllState, seat: number): FreeForAllState {
  if (state.phase !== "playing" || seat !== state.seat)
    throw new Error("Only the active seat can end an open turn");
  return beginTurn({
    ...state,
    seat: state.turnOrder[(state.turnOrder.indexOf(seat) + 1) % state.turnOrder.length],
  });
}
