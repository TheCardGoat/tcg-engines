import type { GameState, Move } from "../types";
import { definition, detach, playerName, rememberFaces, shuffle, slotName, stage } from "../table";

export type SearchChoice =
  | { kind: "search"; filter?: "agent" | "source" }
  | { kind: "stageFound"; id: string }
  | { kind: "stageDiscovered" };

export function searchOptions(state: GameState, plan: SearchChoice): Move[] {
  const seat = state.actor;
  const p = state.players[seat];
  if (plan.kind !== "search")
    return p.grid.map((_, slot) => ({
      id: "effect:slot:" + slot,
      slot,
      kind: "effect",
      targetSeat: seat,
      label: "Stage in " + slotName(slot),
    }));
  const choices = p.network.filter((c) => !plan.filter || definition(c).type === plan.filter);
  if (!choices.length)
    return [{ kind: "effect", id: "effect:shuffle", label: "No match. Shuffle the Network." }];
  return choices.map((c) => ({
    id: "effect:find:" + c.id,
    kind: "effect",
    label: definition(c).name,
    cardId: c.id,
  }));
}
export function searchPrompt(plan: SearchChoice) {
  if (plan.kind === "stageDiscovered") return "Choose where to stage the discovered card forged.";
  if (plan.kind === "stageFound") return "Choose where to stage the source.";
  return "Search your Network. Select one matching " + (plan.filter ?? "card") + ".";
}
export function applySearch(state: GameState, plan: SearchChoice, move: Move): boolean {
  const seat = state.actor;
  const p = state.players[seat];
  if (plan.kind === "stageDiscovered") {
    stage(state, seat, state.delve!.engaged!, move.slot!, true);
    return true;
  }
  if (plan.kind === "stageFound") {
    stage(
      state,
      seat,
      p.network.find((c) => c.id === plan.id)!,
      move.slot!,
    );
  } else if (move.cardId) {
    const c = p.network.find((c) => c.id === move.cardId)!;
    if (plan.filter)
      state.log.push(playerName(state, seat) + " found and showed " + definition(c).name + ".");
    if (plan.filter === "source") {
      state.ability!.effect = { kind: "stageFound", id: c.id };
      return false;
    }
    const known = plan.filter || (p.network.length === 1 && p.knownNetwork?.includes(c.id));
    detach(state, seat, c);
    p.council.push(c);
    if (known) rememberFaces(p, "council", [c]);
  }
  // The publisher requires a shuffle even when a filtered search misses.
  if (p.network.length > 1) {
    delete p.knownNetwork;
    shuffle(state, p.network);
  }
  return true;
}
