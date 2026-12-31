import { requireImplemented } from "./cards/implemented";
import type { Player, Card, GameState, GameEvent, PublicTarget, Seat } from "./types";

export const rival = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
export const definition = (card: Card) => requireImplemented(card.def);
export const adjacent = (a: number, b: number) =>
  Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) + Math.abs((a % 3) - (b % 3)) === 1;
export const slotName = (slot: number) =>
  `${["front", "middle", "back"][Math.floor(slot / 3)]} ${["Archives", "Council", "Network"][slot % 3]}`;

export function playerName(state: GameState, seat: Seat): string {
  const name = state.players[seat].name;
  return state.players[rival(seat)].name === name ? `Player ${seat + 1} (${name})` : name;
}

/** Record only information that both seats can know. Targets use board coordinates. */
export function notePublicAction(
  state: GameState,
  seat: Seat,
  message: string,
  target?: PublicTarget,
): void {
  state.lastPublicAction = { logIndex: state.log.length, seat, target };
  state.log.push(`${playerName(state, seat)} ${message}.`);
}

export function randomIndex(state: Pick<GameState, "random">, length: number): number {
  state.random = (Math.imul(state.random, 1664525) + 1013904223) >>> 0;
  return Math.floor((state.random / 0x100000000) * length);
}

export function shuffle<T>(state: Pick<GameState, "random">, cards: T[]): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomIndex(state, i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
}

// A multiset of publicly revealed faces, never instance IDs or positions.
export function rememberFaces(player: Player, zone: "archives" | "council", cards: Card[]) {
  if (!cards.length) return;
  const memory = (player.knownDistricts ??= {});
  (memory[zone] ??= []).push(...cards.map((card) => card.def));
  memory[zone].sort();
}

export function forgetDeparture(player: Player, zone: "archives" | "council", face?: string) {
  const known = player.knownDistricts?.[zone];
  if (!known) return;
  // A hidden departure might have been any one known face. Keep only
  // multiplicities guaranteed in every case, independent of the actual card.
  for (const id of face ? [face] : new Set(known)) {
    const index = known.indexOf(id);
    if (index >= 0) known.splice(index, 1);
  }
}

export function archiveTop(state: GameState, seat: Seat, count = 1) {
  for (const card of state.players[seat].network.slice(0, count))
    discard(state, seat, card, "archive");
}

export function draw(state: GameState, seat: Seat, count = 1): void {
  const player = state.players[seat];
  const drawn = player.network.splice(0, count);
  rememberFaces(
    player,
    "council",
    drawn.filter((c, i) => player.knownNetwork?.[i] === c.id),
  );
  player.council.push(...drawn);
  player.knownNetwork?.splice(0, count);
}

export function queueEvent(state: GameState, event: Omit<GameEvent, "used">): void {
  state.pendingEvents.push({ ...event, used: [] });
}

export function detach(state: GameState, owner: Seat, card: Card, publicFace = false): void {
  const player = state.players[owner];
  const gridIndex = player.grid.findIndex((c) => c?.id === card.id);
  if (gridIndex >= 0) {
    player.grid[gridIndex] = null;
    const sources = player.grid.flatMap((c) =>
      c?.forged && (c.def === "PRC-018" || c.def === "PRC-094") ? [c.id] : [],
    );
    if (sources.length)
      queueEvent(state, {
        type: "leaveGrid",
        seat: owner,
        cardId: card.id,
        slot: gridIndex,
        sources,
      });
    for (let d = state.delve; d; d = d.outside?.delve ?? null) {
      if (d.engaged?.id === card.id) d.engagementMoved = true;
      if (d.barrierBonuses) delete d.barrierBonuses[card.id];
    }
  }
  for (const zone of [
    player.council,
    player.archives,
    player.scrap,
    player.network,
    player.score,
  ]) {
    const index = zone.findIndex((c) => c.id === card.id);
    if (index >= 0) {
      if (zone === player.council || zone === player.archives)
        forgetDeparture(
          player,
          zone === player.council ? "council" : "archives",
          publicFace ? card.def : undefined,
        );
      zone.splice(index, 1);
    }
  }
  if (player.knownNetwork?.includes(card.id)) {
    player.knownNetwork = player.knownNetwork.filter((id) => id !== card.id);
  }
  const aside = state.delve?.aside;
  const i = aside?.findIndex((c) => c.id === card.id) ?? -1;
  if (aside && i >= 0) {
    aside.splice(i, 1);
    if (state.delve?.engaged?.id === card.id) state.delve.engagementMoved = true;
  }
}

/** Shifts can enter an empty slot. Swaps require two cards. Neither changes card state. */
export function moveInGrid(
  state: GameState,
  seat: Seat,
  from: number,
  to: number,
  kind: "shift" | "swap",
) {
  const { grid } = state.players[seat];
  if (
    !grid[from] ||
    from === to ||
    to < 0 ||
    to >= 9 ||
    (kind === "shift" ? !adjacent(from, to) : !grid[to])
  )
    throw new RangeError("Invalid grid move");
  [grid[from], grid[to]] = [grid[to], grid[from]];
  for (const slot of [to, from]) {
    const card = grid[slot];
    if (!card) continue;
    for (let d = state.delve; d; d = d.outside?.delve ?? null)
      if (d.engaged?.id === card.id) d.engagementMoved = true;
    queueEvent(state, { type: kind, seat, slot, cardId: card.id });
  }
}

export function unforge(state: GameState, card: Card) {
  card.forged = false;
  for (let d = state.delve; d; d = d.outside?.delve ?? null) {
    if (d.barrierBonuses) delete d.barrierBonuses[card.id];
  }
}

export function resetCard(card: Card): void {
  card.exhausted = false;
  card.forged = false;
  card.tokens = 0;
}

export function checkScore(state: GameState): void {
  for (const seat of [0, 1] as const) {
    if (state.players[seat].score.length >= 3) {
      state.winner = seat;
      state.phase = "finished";
      state.log.push(`${state.players[seat].name} secured three agents and won.`);
      return;
    }
  }
}

export function discard(
  state: GameState,
  owner: Seat,
  card: Card,
  mode: "archive" | "scrap",
): void {
  detach(state, owner, card);
  resetCard(card);
  if (mode === "scrap" && definition(card).type === "agent") {
    const winner = rival(owner);
    state.players[winner].score.push(card);
    state.log.push(`${state.players[winner].name} secured ${definition(card).name}.`);
    checkScore(state);
  } else {
    state.players[owner][mode === "scrap" ? "scrap" : "archives"].push(card);
  }
}

export function finishMoment(state: GameState, seat: Seat, card: Card) {
  discard(state, seat, card, "scrap");
  // A played moment's "after" window precedes the windows opened by its
  // instructions. It is already in Scrap when Rix Rewind can see it.
  state.pendingEvents.unshift({ type: "moment", seat, cardId: card.id, used: [] });
}

export function forge(state: GameState, seat: Seat, card: Card, slot: number): void {
  const player = state.players[seat];
  const def = definition(card);
  card.forged = true;
  if (def.unique) {
    // Correct uniqueness before any reactions. A seeker always stays in its area.
    // https://rules.hubworldaidalon.com/docs/glossary/U/unique-symbol/
    const previous = player.grid.find(
      (other) =>
        other &&
        other.id !== card.id &&
        other.forged &&
        definition(other).name === def.name &&
        definition(other).subtitle === def.subtitle,
    );
    if (definition(player.seeker).name === def.name) discard(state, seat, card, "scrap");
    else if (previous) discard(state, seat, previous, "scrap");
  }
  if (state.winner === null) queueEvent(state, { type: "forge", seat, cardId: card.id, slot });
}

export function stage(
  state: GameState,
  seat: Seat,
  card: Card,
  slot: number,
  forged = false,
): void {
  const player = state.players[seat];
  const existing = player.grid[slot];
  if (existing) discard(state, seat, existing, existing.forged ? "scrap" : "archive");
  if (state.winner !== null) return;
  detach(state, seat, card, forged);
  resetCard(card);
  player.grid[slot] = card;
  queueEvent(state, { type: "stage", seat, slot, cardId: card.id, stagedForged: forged });
  if (forged) forge(state, seat, card, slot);
}

export function findCard(state: GameState, id: string): Card | undefined {
  for (const p of state.players) {
    if (p.seeker.id === id) return p.seeker;
    for (const zone of [p.grid, p.council, p.archives, p.network, p.score, p.scrap]) {
      const card = zone.find((c) => c?.id === id);
      if (card) return card;
    }
  }
  if (state.delve?.engaged?.id === id) return state.delve.engaged;
  return state.delve?.aside.find((c) => c.id === id);
}
