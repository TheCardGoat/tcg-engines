import {
  definition,
  detach,
  discard,
  draw,
  playerName,
  rememberFaces,
  resetCard,
  rival,
  shuffle,
  slotName,
} from "../table";
import type { Card, GameState, Move, Seat } from "../types";
import { gridTargets } from "./grid-choices";

type Area = "council" | "archives" | "scrap";
export type ZoneChoice =
  | { kind: "archiveGrid"; follow: "shuffle" | "cool" | "exhaust" | "network" }
  | { kind: "archiveCouncil"; follow: "draw" | "gain" | "transfer" | "none" }
  | { kind: "recover"; destination: "council" | "archives" }
  | { kind: "shuffleInto"; from: Area; draw?: boolean; count: 1 | 2; marked?: string[] }
  | { kind: "scrapArchive"; gain?: number; archivePassed?: true; guard?: true }
  | { kind: "showAgent" }
  | { kind: "payForUnforge" };

// The identity of a shuffled card and its final position are private. A shuffle
// clears every previously known position, including positions below the top.
export function shuffleInto(state: GameState, seat: Seat, cards: Card[]) {
  const p = state.players[seat];
  for (const card of cards) {
    detach(state, seat, card);
    resetCard(card);
    p.network.push(card);
  }
  delete p.knownNetwork;
  shuffle(state, p.network);
}

export function canRecycle(card: Card) {
  const type = definition(card).type;
  return type === "obstacle" || type === "source";
}
export function archiveSlots(state: GameState, seat: Seat) {
  return state.players[seat].grid.flatMap((card, i) => {
    if (!card) return [];
    return state.players.some((p) => p.grid.some((c) => c && c.id !== card.id && !c.exhausted))
      ? [i]
      : [];
  });
}
function areaOptions(state: GameState, zone: Area, filter: (c: Card) => boolean = () => true) {
  return state.players[state.actor][zone].filter(filter).map((c): Move => ({
    id: `effect:${zone}:${c.id}`,
    kind: "effect",
    cardId: c.id,
    label: zone + " · " + definition(c).name,
  }));
}
export function zoneOptions(state: GameState, plan: ZoneChoice): Move[] {
  const seat = state.actor;
  const p = state.players[seat];
  switch (plan.kind) {
    case "archiveGrid":
    case "payForUnforge": {
      const cost = plan.kind === "payForUnforge";
      const slots =
        !cost && plan.follow === "exhaust"
          ? archiveSlots(state, seat)
          : gridTargets(state, seat, cost || plan.follow === "shuffle" ? "unforged" : undefined);
      return slots
        .filter((i) => !cost || !p.grid[i]!.exhausted)
        .map((slot) => ({
          id: "effect:slot:" + slot,
          slot,
          kind: "effect",
          targetSeat: seat,
          label:
            (cost ? "Exhaust " : plan.follow === "network" ? "Shuffle " : "Archive ") +
            definition(p.grid[slot]!).name +
            " · " +
            slotName(slot),
        }));
    }
    case "archiveCouncil":
      return areaOptions(state, "council");
    case "scrapArchive":
      return areaOptions(state, "archives");
    case "recover":
      return areaOptions(state, "scrap", (c) => c.id !== state.ability!.source);
    case "shuffleInto":
      return areaOptions(
        state,
        plan.from,
        (c) => (plan.from !== "scrap" || canRecycle(c)) && !plan.marked?.includes(c.id),
      );
    case "showAgent": {
      const agent = (c: Card) => definition(c).type === "agent";
      return [...areaOptions(state, "council", agent), ...areaOptions(state, "archives", agent)];
    }
  }
}

export function zonePrompt(plan: ZoneChoice) {
  switch (plan.kind) {
    case "archiveGrid":
      return plan.follow === "network"
        ? "Choose a card to shuffle into your Network."
        : "Choose a grid card to archive.";
    case "payForUnforge":
      return "Exhaust a facedown card.";
    case "archiveCouncil":
      return "Archive a card from your Council.";
    case "recover":
      return "Move a card from your Scrap to your " + plan.destination + ".";
    case "shuffleInto":
      return (
        "Choose " + (plan.count - (plan.marked?.length ?? 0)) + " to shuffle into your Network."
      );
    case "scrapArchive":
      return "Scrap one card from your Archives.";
    case "showAgent":
      return "Show an agent in your Council or Archives.";
  }
}

export function showFace(state: GameState, seat: Seat, card: Card, zone: "archives" | "council") {
  const p = state.players[seat];
  // Repeatedly showing a single copy never implies that there is a second.
  if (!p.knownDistricts?.[zone]?.includes(card.def)) rememberFaces(p, zone, [card]);
  state.log.push(`${playerName(state, seat)} showed ${definition(card).name} from their ${zone}.`);
}

export function applyZoneChoice(state: GameState, plan: ZoneChoice, move: Move): boolean {
  const seat = state.actor;
  const p = state.players[seat];
  const ability = state.ability!;
  const selected = (zone: Area) => p[zone].find((c) => c.id === move.cardId)!;
  switch (plan.kind) {
    case "archiveGrid": {
      const card = p.grid[move.slot!]!;
      if (plan.follow === "network") {
        shuffleInto(state, seat, [card]);
        break;
      }
      discard(state, seat, card, "archive");
      if (plan.follow === "cool") {
        p.heat--;
        break;
      }
      ability.effect =
        plan.follow === "shuffle"
          ? { kind: "shuffleInto", from: "archives", count: 1 }
          : { kind: "grid", order: "exhaust", filter: "ready" };
      return false;
    }
    case "payForUnforge":
      p.grid[move.slot!]!.exhausted = true;
      ability.effect = { kind: "grid", order: "unforge", owner: rival(seat), filter: "four" };
      return false;
    case "archiveCouncil":
      discard(state, seat, selected("council"), "archive");
      if (plan.follow === "gain") p.shards += 3;
      if (plan.follow === "transfer") {
        p.heat--;
        state.players[rival(seat)].heat++;
      }
      if (plan.follow === "draw") {
        p.shards += 2;
        draw(state, seat);
      }
      break;
    case "scrapArchive":
      discard(state, seat, selected("archives"), "scrap");
      if (state.winner === null) p.shards += plan.gain ?? 0;
      if (state.winner === null && plan.guard) {
        const d = state.delve!;
        d.engagementScrap = (d.engagementScrap ?? 0) + 3;
      }
      if (state.winner === null && plan.archivePassed) {
        const other = rival(seat);
        discard(state, other, state.players[other].grid[state.event!.slot!]!, "archive");
      }
      break;
    case "recover": {
      const card = selected("scrap");
      detach(state, seat, card);
      p[plan.destination].push(card);
      rememberFaces(p, plan.destination, [card]);
      break;
    }
    case "shuffleInto": {
      const ids = [...(plan.marked ?? []), move.cardId!];
      if (ids.length < plan.count) {
        plan.marked = ids;
        return false;
      }
      shuffleInto(
        state,
        seat,
        ids.map((id) => p[plan.from].find((c) => c.id === id)!),
      );
      if (plan.draw) draw(state, seat);
      break;
    }
    case "showAgent": {
      const zone = p.council.some((c) => c.id === move.cardId) ? "council" : "archives";
      showFace(state, seat, selected(zone), zone);
      p.shards += 4;
      draw(state, seat);
      break;
    }
  }
  return true;
}
