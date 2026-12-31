import { activeAbilities, canUseAbility, type Knowledge } from "./requirements";
import { definition, rival } from "../table";
import { districts, type Card, type GameState, type Seat } from "../types";

/** Repeat the entire discovery, including the original costs. The repeat
 * itself may already consume a Council card, a shard or an exhaustion.
 * See the Emperor Drejj / Double Trouble example under Reaction Window. */
function canRepeatDiscovery(
  state: GameState,
  seat: Seat,
  source: Card,
  knowledge: Knowledge,
): boolean {
  const { event, delve } = state;
  const engaged = delve?.engaged;
  if (
    event?.type !== "discovered" ||
    event.seat !== seat ||
    event.abilityIndex === undefined ||
    !engaged ||
    event.cardId !== engaged.id ||
    delve.engagementMoved ||
    delve.confront
  )
    return false;
  const original = activeAbilities(state, seat, engaged)[event.abilityIndex];
  if (original?.timing !== "discover") return false;
  const players: GameState["players"] = [...state.players];
  const p = { ...players[seat] };
  players[seat] = p;
  if (source.def === "PRC-127") {
    p.shards -= definition(source).cost ?? 0;
    p.council =
      knowledge === "public" ? p.council.slice(1) : p.council.filter((c) => c.id !== source.id);
  } else {
    p.grid = p.grid.map((c) => (c?.id === source.id ? { ...c, exhausted: true } : c));
  }
  return canUseAbility({ ...state, players }, seat, engaged, event.abilityIndex, knowledge);
}

export function reactionEligible(
  state: GameState,
  seat: Seat,
  card: Card,
  index: number,
  knowledge: Knowledge = "controller",
): boolean {
  const event = state.event;
  if (
    !event ||
    definition(card).abilities?.[index]?.timing !== "reaction" ||
    event.used.includes(`${card.id}:${index}`)
  )
    return false;
  if (!canUseAbility(state, seat, card, index, knowledge)) return false;
  // November glossary, "As". A historical event alone cannot keep an
  // interrupted breach open after the delve or district has changed.
  if (
    event.type === "breach" &&
    (state.phase !== "breachComplete" ||
      state.delve?.attacker !== event.seat ||
      state.delve.district !== event.district)
  )
    return false;
  if (definition(card).cache && index === 0)
    return event.type === "forge" && event.cardId === card.id;
  switch (card.def) {
    case "PRC-001":
    case "PRC-013":
      return event.type === "breach" && event.seat === seat && event.district === "archives";
    case "PRC-008":
    case "PRC-030":
    case "PRC-083":
    case "PRC-152":
    case "PRC-117":
    case "PRC-118":
    case "PRC-157":
    case "PRC-154":
      return event.type === "breach" && event.seat === seat;
    case "PRC-055":
      return event.type === "forge" && event.cardId === card.id && state.delve !== null;
    case "PRC-090":
      return event.type === "round";
    case "PRC-122":
      return (
        event.type === "stage" &&
        event.seat === seat &&
        !(
          event.stagedForged ?? state.players[seat].grid.find((c) => c?.id === event.cardId)?.forged
        )
      );
    case "PRC-164":
      return event.type === "breach" && event.seat === seat && event.district === "council";
    case "PRC-023":
    case "PRC-057":
    case "PRC-102":
    case "PRC-113":
    case "PRC-103":
      return event.type === "forge" && event.cardId === card.id;
    case "PRC-004":
    case "PRC-136":
    case "PRC-114":
    case "PRC-135":
      return event.type === "breach" && event.seat === seat && event.district === "network";
    case "PRC-064":
      return event.type === "forge" && event.seat === seat;
    case "PRC-106":
      return (event.type === "shift" || event.type === "swap") && event.cardId === card.id;
    case "PRC-018":
    case "PRC-094":
      return (
        event.type === "leaveGrid" && event.seat === seat && !!event.sources?.includes(card.id)
      );
    case "PRC-028":
      return event.type === "moment" && event.seat === seat;
    case "PRC-042":
      return event.type === "forge" && event.cardId === card.id;
    case "PRC-049":
      return event.type === "endDelve" && event.cardId === card.id;
    case "PRC-098":
      return event.type === "reset";
    case "PRC-100":
      return event.type === "forge" && event.cardId === card.id;
    case "PRC-007":
    case "PRC-040":
    case "PRC-129":
    case "PRC-131":
    case "PRC-142": {
      const d = state.delve;
      if (
        !d ||
        d.row >= 3 ||
        event.seat !== d.attacker ||
        event.slot !== d.row * 3 + districts.indexOf(d.district)
      )
        return false;
      const passed = state.players[rival(d.attacker)].grid[event.slot];
      if (card.def === "PRC-142")
        return (
          event.type === "approach" &&
          state.phase === "instant" &&
          seat === d.attacker &&
          !!passed?.forged &&
          event.cardId === passed.id
        );
      if (event.type !== "passSlot" || state.phase !== "passSlot") return false;
      if (card.def === "PRC-129") return true;
      if (!passed || passed.id !== event.cardId) return false;
      if (card.def === "PRC-040") return card.id === passed.id;
      return seat === d.attacker && (card.def === "PRC-131" || passed.forged);
    }
    case "PRC-025":
    case "PRC-105":
    case "PRC-148":
      return event.type === "startDiscovery" && event.seat === seat && event.district === "council";
    case "PRC-081":
      return (
        event.type === "startDiscovery" && event.seat === seat && event.district === "archives"
      );
    case "PRC-091":
      return event.type === "startDiscovery" && event.seat === seat && event.district === "network";
    case "PRC-121":
      return event.type === "breach" && event.seat === seat;
    case "PRC-126":
      return event.type === "breach" && event.seat === seat && event.district === "archives";
    case "PRC-161": {
      const d = state.delve;
      return (
        event.type === "engagement" &&
        event.seat === seat &&
        d?.row === 3 &&
        d.district !== "archives" &&
        !!d.engaged &&
        !d.engagementMoved &&
        definition(d.engaged).type === "moment"
      );
    }
    case "PRC-014":
    case "PRC-127":
      return canRepeatDiscovery(state, seat, card, knowledge);
    case "PRC-115":
    case "PRC-156":
      return (
        event.type === "trigger" &&
        !event.canceled &&
        (card.def === "PRC-156" || !!state.delve?.confront || !!event.asConfront)
      );
    case "PRC-009":
    case "PRC-015":
    case "PRC-092":
    case "PRC-093":
    case "PRC-123":
    case "PRC-124":
    case "PRC-132":
    case "PRC-133":
    case "PRC-155": {
      const d = state.delve;
      if (
        event.type !== "engagement" ||
        !d?.engaged ||
        d.engagementMoved ||
        d.engaged.id !== event.cardId
      )
        return false;
      const attacker = d.attacker === seat;
      const type = definition(d.engaged).type;
      if (card.def === "PRC-009")
        return !attacker && ["agent", "obstacle", "source"].includes(type);
      if (d.row >= 3) return false;
      switch (card.def) {
        case "PRC-015":
        case "PRC-132":
          return attacker;
        case "PRC-092":
          return attacker && d.confront && definition(d.engaged).barrier !== undefined;
        case "PRC-124":
          return attacker && d.confront;
        case "PRC-093":
          return d.confront && type === "obstacle";
        case "PRC-123":
          return !attacker && !d.confront;
        case "PRC-133":
          return !attacker && d.confront && type === "obstacle";
        case "PRC-155":
          return !attacker;
      }
    }
    default:
      return false;
  }
}
