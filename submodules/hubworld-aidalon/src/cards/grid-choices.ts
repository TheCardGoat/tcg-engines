import { adjacent, definition, forge, moveInGrid, slotName, unforge } from "../table";
import type { Card, GameState, Move, Seat } from "../types";
import { effectiveShardCost } from "./modifiers";

type Filter =
  | "forged"
  | "unforged"
  | "others"
  | "front"
  | "back"
  | "ready"
  | "tiredSource"
  | "highest"
  | "affordable"
  | "three"
  | "four"
  | "exhaustOrUnforge";
export type GridChoice = {
  kind: "grid";
  order: "shift" | "swap" | "unforge" | "unforgeExhaust" | "forge" | "exhaust" | "ready";
  /** Omit to allow a choice of either grid with the same move. */
  owner?: Seat;
  filter?: Filter;
  from?: number;
  /** A cipher can require a front to back swap. */
  back?: true;
};

function matches(
  state: GameState,
  seat: Seat,
  c: Card,
  i: number,
  filter: Filter | undefined,
  source?: string,
) {
  switch (filter) {
    case "forged":
      return c.forged;
    case "unforged":
      return !c.forged;
    case "others":
      return c.id !== source;
    case "front":
      return i < 3;
    case "back":
      return i >= 6;
    case "three":
      return c.forged && effectiveShardCost(state, seat, c) <= 3;
    case "four":
      return c.forged && effectiveShardCost(state, seat, c) <= 4;
    case "ready":
      return !c.exhausted;
    case "tiredSource":
      return c.forged && c.exhausted && definition(c).type === "source";
    case "highest": {
      // Shard costs apply to a controller's facedown cards as well. Only a
      // forged card can be turned facedown, even on a tie.
      const cost = effectiveShardCost(state, seat, c);
      return (
        c.forged &&
        !state.players[seat].grid.some(
          (other) => other && effectiveShardCost(state, seat, other) > cost,
        )
      );
    }
    case "affordable":
      return !c.forged && effectiveShardCost(state, seat, c) <= state.players[seat].shards + 3;
    case "exhaustOrUnforge":
      return c.forged || !c.exhausted;
    default:
      return true;
  }
}
export function gridTargets(state: GameState, seat: Seat, filter?: Filter, source?: string) {
  return state.players[seat].grid.flatMap((c, i) =>
    c && matches(state, seat, c, i, filter, source) ? [i] : [],
  );
}

export function gridMoves(state: GameState, plan: GridChoice): Move[] {
  const owners: Seat[] = plan.owner === undefined ? [0, 1] : [plan.owner];
  return owners.flatMap((owner) => {
    const { grid } = state.players[owner];
    const { from, order } = plan;
    const slots =
      from !== undefined && order === "shift"
        ? grid.flatMap((_, i) => (adjacent(from, i) ? [i] : []))
        : gridTargets(
            state,
            owner,
            from !== undefined && plan.back ? "back" : plan.filter,
            state.ability?.source,
          );
    return slots
      .filter((slot) => slot !== from)
      .map((slot) => {
        const c = grid[slot];
        const title = !c
          ? "empty slot"
          : c.forged || owner === state.actor
            ? definition(c).name
            : "facedown card";
        const place = owner === state.actor ? "Your" : "Opposing";
        const price =
          order === "forge" && c
            ? " · " + Math.max(0, effectiveShardCost(state, owner, c) - 3) + " shards"
            : "";
        return {
          id: `effect:grid:${owner}:${slot}`,
          kind: "effect",
          slot,
          from,
          targetSeat: owner,
          label: `${place} ${slotName(slot)} · ${title}${price}`,
        };
      });
  });
}
export function gridPrompt({ order, from }: GridChoice) {
  switch (order) {
    case "shift":
      return from === undefined ? "Choose a card to shift." : "Choose an adjacent slot.";
    case "swap":
      return from === undefined
        ? "Choose the first card to swap."
        : "Choose the other card to swap.";
    case "unforge":
      return "Choose a forged card to turn facedown.";
    case "ready":
      return "Ready a forged source.";
    case "exhaust":
      return "Choose a card to exhaust.";
    case "unforgeExhaust":
      return "Choose an opposing grid card to unforge and exhaust.";
    case "forge":
      return "Choose a card to forge at a 3-shard discount.";
  }
}

export function applyGridMove(state: GameState, plan: GridChoice, move: Move): boolean {
  const owner = move.targetSeat!;
  const slot = move.slot!;
  const { order, from } = plan;
  if (order === "shift" || order === "swap") {
    if (from === undefined) {
      state.ability!.effect = { ...plan, owner, from: slot };
      return false;
    }
    moveInGrid(state, owner, from, slot, order);
  } else {
    const p = state.players[owner];
    const card = p.grid[slot]!;
    if (order === "exhaust" || order === "ready") card.exhausted = order === "exhaust";
    else if (order === "forge") {
      p.shards -= Math.max(0, effectiveShardCost(state, owner, card) - 3);
      forge(state, owner, card, slot);
    } else {
      if (card.forged) unforge(state, card);
      if (order === "unforgeExhaust") card.exhausted = true;
    }
  }
  return true;
}
