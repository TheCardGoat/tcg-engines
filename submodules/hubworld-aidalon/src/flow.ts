import { councilLimit } from "./cards/modifiers";
import { starterDecks } from "./catalog";
import { activeAbilities, canUseAbility } from "./effects";
import {
  checkScore,
  definition,
  discard,
  draw,
  notePublicAction,
  queueEvent,
  randomIndex,
  rememberFaces,
  finishMoment,
  forgetDeparture,
  rival,
  shuffle,
  slotName,
} from "./table";
import {
  districts,
  type Card,
  type Delve,
  type District,
  type GameState,
  type Player,
  type Seat,
} from "./types";

export function createGame(
  options: { seed?: number; decks?: readonly [string, string]; firstPlayer?: Seat } = {},
): GameState {
  function starter(seat: Seat) {
    const id = options.decks?.[seat] ?? starterDecks[seat % starterDecks.length].id;
    const deck = starterDecks.find((d) => d.id === id);
    if (!deck) throw new RangeError(`Unknown starter deck: ${id}`);
    return deck;
  }
  return dealMatch([starter(0), starter(1)], options);
}

interface MatchDeck {
  name: string;
  seeker: string;
  cards: readonly string[];
}
export function dealMatch(
  decks: readonly [MatchDeck, MatchDeck],
  options: { seed?: number; firstPlayer?: Seat },
): GameState {
  const seed = options.seed ?? Math.floor(Math.random() * 0x100000000);
  const first = options.firstPlayer ?? (((seed >>> 0) % 2) as Seat);
  const makePlayer = (seat: Seat): Player => {
    const deck = decks[seat];
    const make = (def: string, index: number): Card => ({
      def,
      id: `p${seat}-${index}`,
      forged: false,
      exhausted: false,
      tokens: 0,
    });
    return {
      name: deck.name,
      shards: 0,
      actions: 0,
      actionsTaken: 0,
      heat: 0,
      seeker: make(deck.seeker, -1),
      grid: Array(9).fill(null),
      council: [],
      archives: [],
      scrap: [],
      score: [],
      network: deck.cards.map(make),
    };
  };
  const state: GameState = {
    version: 1,
    random: seed >>> 0,
    round: 1,
    phase: "mulligan",
    active: first,
    actor: first,
    firstPlayer: first,
    winner: null,
    players: [makePlayer(0), makePlayer(1)],
    selected: [],
    mulligansDone: 0,
    passes: 0,
    nextWindow: "main",
    delve: null,
    ability: null,
    reactions: [],
    pendingEvents: [],
    log: ["Each seeker drew five cards."],
  };
  for (const seat of [0, 1] as const) {
    const network = state.players[seat].network;
    // A public card instance ID must not encode its definition or draw order.
    const ids = network.map((card) => card.id);
    shuffle(state, ids);
    network.forEach((card, index) => {
      card.id = ids[index];
    });
    shuffle(state, network);
    draw(state, seat, 5);
  }
  return state;
}

export function openWindow(state: GameState, kind: "main" | "approach"): void {
  state.phase = "instant";
  state.passes = 0;
  state.windowLogStart = state.log.length;
  state.nextWindow = kind;
  if (kind === "approach" && state.delve && state.delve.row < 3) {
    const c = confrontedSlot(state);
    if (c?.forged)
      queueEvent(state, {
        type: "approach",
        seat: state.delve.attacker,
        cardId: c.id,
        slot: gridSlot(state.delve),
      });
  }
  state.actor =
    kind === "approach" && state.delve ? rival(state.delve.attacker) : state.firstPlayer;
}

export function confirmMulligan(state: GameState): void {
  const player = state.players[state.actor];
  const setAside = player.council.filter((c) => state.selected.includes(c.id));
  player.council = player.council.filter((c) => !state.selected.includes(c.id));
  draw(state, state.actor, setAside.length);
  if (setAside.length) {
    player.network.push(...setAside);
    shuffle(state, player.network);
  }
  state.log.push(
    `${player.name} kept their opening Council${setAside.length ? ` after replacing ${setAside.length}` : ""}.`,
  );
  state.selected = [];
  state.mulligansDone++;
  state.actor = rival(state.actor);
  if (state.mulligansDone === 2) {
    for (const p of state.players) {
      p.actions = 3;
      p.shards = 5;
    }
    openWindow(state, "main");
    queueEvent(state, { type: "round", seat: state.firstPlayer });
  }
}

export function finishAction(state: GameState): void {
  if (state.winner !== null) return;
  const next = rival(state.active);
  if (state.players[next].actions > 0) state.active = next;
  openWindow(state, "main");
}

export function tiebreaker(state: GameState): Seat {
  const values = (p: Player, seat: Seat) => {
    const forged = p.grid.filter((c) => c?.forged);
    return [
      p.score.length,
      forged.filter((c) => c && definition(c).type === "agent").length,
      -p.heat,
      p.network.length,
      forged.length,
      p.grid.filter(Boolean).length,
      p.council.length,
      p.shards,
      Number(state.firstPlayer === seat),
    ];
  };
  const a = values(state.players[0], 0);
  const b = values(state.players[1], 1);
  const i = a.findIndex((value, i) => value !== b[i]);
  return a[i] > b[i] ? 0 : 1;
}

export function finishRefresh(state: GameState): void {
  for (const seat of [state.firstPlayer, rival(state.firstPlayer)]) {
    const p = state.players[seat];
    if (p.council.length > councilLimit(state, seat)) {
      state.phase = "refresh";
      state.actor = seat;
      return;
    }
  }
  for (const p of state.players) {
    p.seeker.exhausted = false;
    for (const card of p.grid) if (card) card.exhausted = false;
  }
  state.round++;
  state.firstPlayer = rival(state.firstPlayer);
  state.active = state.firstPlayer;
  state.log.push(
    `Round ${state.round}. ${state.players[state.active].name} has the first player token.`,
  );
  openWindow(state, "main");
  queueEvent(state, { type: "round", seat: state.firstPlayer });
}

function startRefresh(state: GameState): void {
  for (const p of state.players) p.actions = 3;
  state.awaitingRefreshDraw = true;
  queueEvent(state, { type: "reset", seat: state.firstPlayer });
}

export function refreshAfterReset(state: GameState): void {
  delete state.awaitingRefreshDraw;
  for (const p of state.players) {
    p.shards = Math.min(p.shards + 1, definition(p.seeker).shardLimit ?? 10);
  }
  const empty = state.players.map((p) => p.network.length === 0);
  // The draw is simultaneous. Use the pre-draw Network sizes to decide the result.
  draw(state, 0);
  draw(state, 1);
  if (empty[0] || empty[1]) {
    state.winner = empty[0] && empty[1] ? tiebreaker(state) : empty[0] ? 1 : 0;
    state.phase = "finished";
    state.log.push(
      `${state.players[state.winner].name} won at the refresh draw${empty.every(Boolean) ? " on tiebreakers" : ""}.`,
    );
    return;
  }
  finishRefresh(state);
}

export const gridSlot = (d: Delve) => d.row * 3 + districts.indexOf(d.district);
export function confrontedSlot(state: GameState): Card | null {
  const d = state.delve;
  return d && d.row < 3 ? state.players[rival(d.attacker)].grid[gridSlot(d)] : null;
}

export function passGridSlot(state: GameState) {
  const d = state.delve!;
  state.phase = "passSlot";
  state.actor = d.attacker;
  d.engaged = null;
  d.confront = false;
  delete d.engagementMoved;
  queueEvent(state, {
    type: "passSlot",
    cardId: confrontedSlot(state)?.id,
    seat: d.attacker,
    slot: gridSlot(d),
  });
}

export function closeWindow(state: GameState): void {
  const d = state.delve;
  if (state.nextWindow === "approach" && d) {
    state.actor = d.attacker;
    if (d.row === 3) state.phase = "heat";
    else if (confrontedSlot(state)) state.phase = "encounter";
    else passGridSlot(state);
  } else if (state.players.every((p) => p.actions === 0)) startRefresh(state);
  else {
    if (!state.players[state.active].actions) state.active = rival(state.active);
    state.phase = "action";
    state.actor = state.active;
  }
}

export function newDelve(seat: Seat, district: District): Delve {
  return {
    attacker: seat,
    district,
    row: 0,
    engaged: null,
    confront: false,
    triggerIndex: 0,
    remaining: 0,
    aside: [],
  };
}

export function returnAside(state: GameState): void {
  const d = state.delve;
  if (!d || d.row < 3) return;
  const zone = state.players[rival(d.attacker)][d.district];
  if (d.district === "network") {
    const player = state.players[rival(d.attacker)];
    if (d.bottomFirst) {
      const returned = d.aside.toReversed();
      if ((player.knownNetwork?.length ?? 0) === zone.length)
        player.knownNetwork = [...(player.knownNetwork ?? []), ...returned.map((c) => c.id)];
      zone.push(...returned);
    } else {
      zone.unshift(...d.aside);
      player.knownNetwork = [...d.aside.map((c) => c.id), ...(player.knownNetwork ?? [])];
    }
  } else if (d.aside.length) {
    rememberFaces(state.players[rival(d.attacker)], d.district, d.aside);
    zone.push(...d.aside);
    shuffle(state, zone);
  }
  d.aside = [];
}

export function endDelve(state: GameState, retreated = false): void {
  const d = state.delve!;
  if (retreated) {
    const slot = gridSlot(d);
    notePublicAction(state, d.attacker, `ended the delve at ${slotName(slot)}`, {
      seat: rival(d.attacker),
      slot,
      district: d.district,
    });
  }
  if (d.engaged) queueEvent(state, { type: "endDelve", seat: d.attacker, cardId: d.engaged.id });
  returnAside(state);
  state.delve = null;
  finishAction(state);
}

export function beginEngagement(state: GameState, card: Card, confront: boolean): void {
  const d = state.delve!;
  d.engaged = card;
  delete d.engagementScrap;
  delete d.engagementBarrier;
  d.confront = confront;
  delete d.engagementMoved;
  d.triggerIndex = 0;
  queueEvent(state, {
    type: "engagement",
    seat: d.attacker,
    cardId: card.id,
    district: d.district,
    slot: d.row < 3 ? gridSlot(d) : undefined,
  });
}

export function advanceTrigger(state: GameState): void {
  const d = state.delve!;
  if (d.engagementMoved) {
    finishEngagement(state, false);
    return;
  }
  const card = d.engaged!;
  const owner = rival(d.attacker);
  const abilities = activeAbilities(state, owner, card);
  while (d.triggerIndex < abilities.length) {
    const ability = abilities[d.triggerIndex];
    if (
      ability.timing === (d.confront ? "confront" : "discover") &&
      canUseAbility(state, owner, card, d.triggerIndex, "public")
    ) {
      state.phase = "engage";
      state.actor = owner;
      return;
    }
    d.triggerIndex++;
  }
  state.actor = d.attacker;
  state.phase = d.confront && definition(card).barrier !== undefined ? "barrier" : "scrap";
}

export function discoverNext(state: GameState): void {
  const d = state.delve!;
  const zone = state.players[rival(d.attacker)][d.district];
  if (d.remaining > 0 && zone.length) {
    d.remaining--;
    const index =
      d.district === "network"
        ? d.bottomFirst
          ? zone.length - 1
          : 0
        : randomIndex(state, zone.length);
    const card = zone.splice(index, 1)[0];
    if (d.district === "network") {
      const known = state.players[rival(d.attacker)].knownNetwork;
      if (known?.[index] === card.id) known.splice(index, 1);
    }
    if (d.district !== "network")
      forgetDeparture(state.players[rival(d.attacker)], d.district, card.def);
    d.aside.push(card);
    beginEngagement(state, card, false);
  } else {
    returnAside(state);
    if (d.outside) {
      resumeOuter(state, d.outside);
      return;
    }
    state.phase = "breachComplete";
    queueEvent(state, { type: "breach", seat: d.attacker, district: d.district });
    notePublicAction(state, d.attacker, `breached ${d.district}`, {
      seat: rival(d.attacker),
      district: d.district,
    });
  }
}

function resumeOuter(state: GameState, saved: NonNullable<Delve["outside"]>) {
  const inner = state.delve!;
  if (saved.resolvingMoment)
    finishMoment(state, saved.momentOwner ?? rival(inner.attacker), saved.resolvingMoment);
  state.delve = saved.delve;
  state.phase = saved.phase;
  state.actor = saved.actor;
  state.reactions = saved.reactions;
  state.event = saved.reactions.at(-1)?.event;
  state.pendingEvents.push(...saved.pendingEvents);
}

export function startDiscovery(state: GameState, count: number) {
  const d = state.delve!;
  d.remaining = count;
  queueEvent(state, { type: "startDiscovery", seat: d.attacker, district: d.district });
}

export function finishEngagement(state: GameState, take: boolean): void {
  const d = state.delve!;
  if (take) discard(state, rival(d.attacker), d.engaged!, "scrap");
  if (state.winner !== null) return;
  delete d.engagementMoved;
  d.engaged = null;
  if (d.row === 3) discoverNext(state);
  else if (d.outside) resumeOuter(state, d.outside);
  else passGridSlot(state);
  checkScore(state);
}
