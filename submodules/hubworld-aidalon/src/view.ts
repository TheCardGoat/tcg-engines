import { effectiveShardCost } from "./cards/modifiers";
import { requireImplemented } from "./cards/implemented";
import { abilityPrompt, effectiveBarrier, effectiveScrap } from "./effects";
import { getLegalMoves } from "./game";
import { definition, playerName, rival, slotName } from "./table";
import { gridSlot } from "./flow";
import type { Card, CardView, GameState, GameView, PlayerView, Seat, WindowContext } from "./types";

function publicWindowContext(state: GameState): WindowContext | null {
  if (state.phase === "mulligan" || state.winner !== null) return null;
  const event = state.event;
  const d = state.delve;
  const ability = state.ability;
  if (ability) {
    const seat = ability.controller;
    const player = state.players[seat];
    const slot = player.grid.findIndex((c) => c?.id === ability.source);
    // A card can be a private effect target without being a public ability source.
    const source =
      ability.resolvingMoment ??
      (player.seeker.id === ability.source ? player.seeker : null) ??
      (slot >= 0 && player.grid[slot]?.forged ? player.grid[slot] : null) ??
      (!d?.engagementMoved && d?.engaged?.id === ability.source ? d.engaged : null);
    if (source) {
      const text =
        ability.resume === "cipher"
          ? `is paying the cipher on ${definition(source).name}`
          : `is resolving ${definition(source).name}`;
      const target =
        slot >= 0
          ? { seat, slot }
          : d?.engaged?.id === source.id
            ? {
                seat: rival(d.attacker),
                slot: d.row < 3 ? gridSlot(d) : undefined,
                district: d.district,
              }
            : undefined;
      return {
        seat,
        text: `${playerName(state, seat)} ${text}.`,
        target,
        abilitySource: target ? true : undefined,
      };
    }
  }
  if (event) {
    const seat = event.seat;
    const who = playerName(state, seat);
    if (event.type === "reset") return { text: "Both players reset their actions." };
    if (event.type === "leaveGrid")
      return { seat, text: `A card left ${who}’s grid.`, target: { seat, slot: event.slot } };
    if (event.type === "moment") return { seat, text: `${who} played a moment.` };
    if (event.type === "endDelve") return { seat, text: `${who} ended the delve.` };
    if (event.type === "round")
      return { seat, text: `${who} has the first player token for round ${state.round}.` };
    if (event.type === "breach" && event.district)
      return {
        seat,
        text: `${who} completed a breach of ${playerName(state, rival(seat))}’s ${event.district}.`,
        target: { seat: rival(seat), district: event.district },
      };
    if ((event.type === "shift" || event.type === "swap") && event.slot !== undefined) {
      return {
        seat,
        text: `${who} moved a card to ${slotName(event.slot)}.`,
        target: { seat, slot: event.slot },
      };
    }
    if (event.type === "stage" || event.type === "forge") {
      const grid = state.players[seat].grid;
      const slot = event.slot ?? grid.findIndex((c) => c?.id === event.cardId);
      const card = grid[slot];
      // The public event contains an internal instance ID. Never project it or
      // resolve a facedown card's printed name when constructing the sentence.
      const faceup = card?.id === event.cardId && card?.forged;
      const title = faceup && card ? definition(card).name : "a facedown card";
      const what =
        event.type === "forge" ? `forged ${faceup ? title : "a card"}` : `staged ${title}`;
      return {
        seat,
        text: `${who} ${what}${slot < 0 ? "" : ` in ${slotName(slot)}`}.`,
        target: slot < 0 ? undefined : { seat, slot },
      };
    }
  }
  if (d && !d.engagementMoved && (!d.outside || d.engaged)) {
    const seat = d.attacker;
    const defender = rival(seat);
    const slot = d.row < 3 ? gridSlot(d) : undefined;
    const place = slot === undefined ? `${d.district} district` : `${slotName(slot)} slot`;
    const defenderPlace = `${playerName(state, defender)}’s ${place}`;
    const step = {
      passSlot: "passed",
      encounter: "is encountering",
      heat: "is breaching",
    } as const;
    const verb =
      state.phase === "passSlot" || state.phase === "encounter" || state.phase === "heat"
        ? step[state.phase]
        : "is approaching";
    const focus = d.engaged
      ? `is ${d.confront ? "confronting" : "discovering"} ${definition(d.engaged).name} in ${defenderPlace}`
      : `${verb} ${defenderPlace}`;
    const approach = `${playerName(state, seat)} ${focus}.`;
    const recent = state.lastPublicAction;
    const instant =
      state.phase === "instant" &&
      recent &&
      state.windowLogStart !== undefined &&
      recent.logIndex >= state.windowLogStart
        ? state.log[recent.logIndex]
        : undefined;
    return {
      seat,
      text: instant ? `${instant} ${approach}` : approach,
      target: { seat: defender, slot, district: d.district },
    };
  }
  if (state.phase === "refresh") return { text: `Round ${state.round} is in its refresh phase.` };
  const last = state.lastPublicAction;
  const message = state.log.at(-1);
  if (last && message && last.logIndex === state.log.length - 1) {
    return { text: message, seat: last.seat, target: last.target };
  }
  if (state.players.every((p) => p.actionsTaken === 0))
    return {
      text: `${playerName(state, state.firstPlayer)} has the first player token for round ${state.round}.`,
      seat: state.firstPlayer,
    };
  // Older saves still have the public match log, without coordinates.
  return message ? { text: message } : null;
}

function promptFor(state: GameState, viewer: Seat): string {
  const d = state.delve;
  if (state.winner !== null) return state.log.at(-1) ?? "Game over.";
  if (state.ability)
    return viewer === state.actor
      ? (abilityPrompt(state) ?? state.ability.text)
      : `${state.players[state.actor].name} is resolving an ability.`;
  if (state.event) {
    const names = {
      round: "the start of the round",
      stage: "staging",
      forge: "forging",
      shift: "shifting a card",
      swap: "swapping cards",
      reset: "resetting actions",
      leaveGrid: "a card leaving the grid",
      moment: "a played moment",
      endDelve: "the end of a delve",
      passSlot: "passing a grid slot",
      approach: "approaching a card",
      startDiscovery: "beginning a district discovery",
      engagement: "engaging a card",
      trigger: state.event.asConfront ? "resolving a confront ability" : "resolving a card ability",
      discovered: "a resolved discovery ability",
      breach: "completing the breach",
    };
    return `Reaction window · ${names[state.event.type]}`;
  }
  switch (state.phase) {
    case "mulligan":
      return "Keep your opening Council or set aside cards to replace.";
    case "action":
      return "Take an action.";
    case "instant":
      return d && !d.outside
        ? `Approaching ${d.row < 3 ? slotName(gridSlot(d)) : `the ${d.district} district`}. Use instants or pass.`
        : "Use instants or pass.";
    case "encounter":
      return "Encounter the card in this grid slot.";
    case "engage":
      return `Resolve the ${d?.confront ? "confront" : "discover"} ability or skip it.`;
    case "barrier":
      return "Pay the barrier or end the delve.";
    case "scrap":
      return "Secure or scrap the card, or leave it in place.";
    case "passSlot":
      return "You passed this slot. Continue the delve or retreat.";
    case "heat":
      return "Generate heat before discovering district cards.";
    case "refresh":
      return "Archive cards until your Council is within its limit.";
    default:
      return "Complete the current game step.";
  }
}

export function projectGame(state: GameState, viewer: Seat): GameView {
  const view = (card: Card, visible: boolean, placeholder = ""): CardView => ({
    id: visible ? card.id : placeholder,
    definition: visible ? definition(card) : null,
    forged: card.forged && definition(card).type !== "seeker",
    exhausted: card.exhausted,
    tokens: card.tokens,
  });
  const gridView = (seat: Seat, c: Card, visible: boolean, placeholder = ""): CardView => {
    const projected = view(c, visible, placeholder);
    if (visible) {
      projected.shardCost = effectiveShardCost(state, seat, c);
      projected.barrierCost = effectiveBarrier(state, seat, c);
      projected.scrapCost = effectiveScrap(state, seat, c);
    }
    return projected;
  };
  const forPlayer = (seat: Seat): PlayerView => {
    const p = state.players[seat];
    const own = seat === viewer;
    return {
      name: p.name,
      actions: p.actions,
      heat: p.heat,
      shards: p.shards,
      networkCount: p.network.length,
      knownNetwork: (p.knownNetwork ?? []).flatMap((id, i) =>
        p.network[i]?.id === id ? [definition(p.network[i])] : [],
      ),
      knownDistricts: p.knownDistricts && {
        archives: p.knownDistricts.archives?.map((id) => requireImplemented(id)),
        council: p.knownDistricts.council?.map((id) => requireImplemented(id)),
      },
      seeker: view(p.seeker, true),
      grid: p.grid.map((c, i) =>
        c ? gridView(seat, c, own || c.forged, `hidden-${seat}-slot-${i}`) : null,
      ),
      council: p.council.map((c, i) => view(c, own, `hidden-${seat}-council-${i}`)),
      archives: p.archives.map((c, i) => view(c, own, `hidden-${seat}-archives-${i}`)),
      scrap: p.scrap.map((c) => view(c, true)),
      score: p.score.map((c) => view(c, true)),
    };
  };
  const d = state.delve;
  const setAside: CardView[] = [];
  if (state.ability?.resolvingMoment) setAside.push(view(state.ability.resolvingMoment, true));
  for (const frame of state.reactions)
    if (frame.event.resolvingMoment) setAside.push(view(frame.event.resolvingMoment, true));
  for (let encounter = d; encounter; encounter = encounter.outside?.delve ?? null) {
    if (encounter.outside?.resolvingMoment)
      setAside.push(view(encounter.outside.resolvingMoment, true));
    setAside.push(...encounter.aside.map((c) => view(c, true)));
  }
  return {
    windowContext: publicWindowContext(state),
    setAside,
    round: state.round,
    firstPlayer: state.firstPlayer,
    actor: state.actor,
    active: state.active,
    phase:
      state.winner !== null
        ? "finished"
        : state.ability
          ? "ability"
          : state.event
            ? "reaction"
            : state.phase,
    search:
      viewer === state.actor && state.ability?.effect?.kind === "search"
        ? state.players[viewer].network.map(definition)
        : undefined,
    effect: viewer === state.actor ? state.ability?.effect?.kind : undefined,
    prompt: promptFor(state, viewer),
    winner: state.winner,
    log: [...state.log],
    players: [forPlayer(0), forPlayer(1)],
    moves: getLegalMoves(state, viewer),
    delve: d && !d.outside ? { attacker: d.attacker, district: d.district, row: d.row } : null,
    // Rulebook p.21: both participants may see a discovered card while set aside.
    engaged: d?.engaged && !d.engagementMoved ? gridView(rival(d.attacker), d.engaged, true) : null,
  };
}
