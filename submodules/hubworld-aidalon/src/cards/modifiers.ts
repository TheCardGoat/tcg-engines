import { adjacent, definition, rival } from "../table";
import type { Card, CardDefinition, GameState, Seat } from "../types";

export function slotOf(state: GameState, owner: Seat, card: Card): number {
  return state.players[owner].grid.findIndex((c) => c?.id === card.id);
}

export function effectiveBarrier(state: GameState, owner: Seat, card: Card): number {
  const printed = definition(card).barrier;
  if (printed === undefined || !card.forged) return 0;
  const slot = slotOf(state, owner, card);
  if (slot < 0) return 0;
  const reductions =
    slot < 3
      ? state.players[rival(owner)].grid.filter((c) => c?.forged && c.def === "PRC-078").length
      : 0;
  let bonus = card.def === "PRC-046" && slot >= 3 && slot < 6 ? 2 : 0;
  if (["agent", "obstacle"].includes(definition(card).type)) {
    state.players[owner].grid.forEach((source, i) => {
      if (!source?.forged || i === slot) return;
      if (source.def === "PRC-017" || (source.def === "PRC-050" && adjacent(i, slot))) bonus++;
    });
  }
  if (state.delve?.engaged?.id === card.id) bonus += state.delve.engagementBarrier ?? 0;
  return Math.max(0, printed + bonus + (state.delve?.barrierBonuses?.[card.id] ?? 0) - reductions);
}

export function effectiveScrap(state: GameState, owner: Seat, card: Card): number {
  let value = definition(card).scrap ?? 0;
  if (state.delve?.engaged?.id === card.id) value += state.delve.engagementScrap ?? 0;
  if (card.def === "PRC-101" && state.players[owner].heat < state.players[rival(owner)].heat)
    value += 4;
  const slot = slotOf(state, owner, card);
  if (slot < 0) return Math.max(0, value);
  if (card.def === "PRC-046" && slot < 3) value += 4;
  if (card.def === "PRC-089" && slot % 3 === 2) value += 3;
  state.players[owner].grid.forEach((source, i) => {
    if (!source?.forged || i === slot) return;
    if (source.def === "PRC-027" || (source.def === "PRC-111" && adjacent(slot, i))) value++;
  });
  return Math.max(0, value);
}

/** Grid reductions affect a facedown card. Rush is a separate printed payment. */
export function effectiveShardCost(state: GameState, owner: Seat, card: Card): number {
  let cost = definition(card).cost ?? 0;
  const slot = slotOf(state, owner, card);
  if (slot < 0) return cost;
  cost += state.players[rival(owner)].grid.filter((c) => c?.forged && c.def === "PRC-010").length;
  state.players[owner].grid.forEach((other, i) => {
    if (!other?.forged || i === slot) return;
    if (other.def === "PRC-024" || (other.def === "PRC-107" && adjacent(i, slot))) cost--;
  });
  return Math.max(0, cost);
}

export function councilLimit(state: GameState, seat: Seat) {
  const player = state.players[seat];
  return (
    (definition(player.seeker).councilLimit ?? 5) +
    player.grid.filter((c) => c?.forged && c.def === "PRC-099").length
  );
}

export function collectShards(state: GameState, owner: Seat, card: Card): number {
  return shardCollectionValue(definition(card), slotOf(state, owner, card));
}

export function shardCollectionValue(card: CardDefinition | null, slot: number) {
  const bonusIcon =
    (card?.id === "PRC-089" && slot % 3 === 1) || (card?.id === "PRC-116" && slot >= 6);
  return (card?.collectShards ?? 0) + Number(bonusIcon);
}
