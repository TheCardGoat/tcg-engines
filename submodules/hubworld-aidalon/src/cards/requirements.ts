import { archiveSlots, canRecycle } from "./zone-choices";
import { exhaustible, paymentTotal } from "./payments";
import { gridTargets } from "./grid-choices";
import { slotOf } from "./modifiers";
import { adjacent, definition, rival } from "../table";
import { districts, type Card, type CardDefinition, type GameState, type Seat } from "../types";

function readyFront(state: GameState, seat: Seat) {
  return state.players[seat].grid.slice(0, 3).filter((c) => c && !c.exhausted).length;
}

export type Knowledge = "public" | "controller";
function stageable(state: GameState, seat: Seat, knowledge: Knowledge) {
  if (knowledge === "public") return state.players[seat].council.length > 0;
  return state.players[seat].council.some((c) => definition(c).type !== "moment");
}

/** Constant grants come after all printed instructions, one per source. */
export function activeAbilities(
  state: GameState,
  seat: Seat,
  card: Card,
): NonNullable<CardDefinition["abilities"]> {
  const printed = definition(card).abilities ?? [];
  if (!card.forged || definition(card).type !== "obstacle") return printed;
  const slot = slotOf(state, seat, card);
  if (slot < 0) return printed;
  const grants = state.players[seat].grid.filter(
    (c, i) => c?.forged && c.def === "PRC-097" && adjacent(i, slot),
  );
  if (!grants.length) return printed;
  return [
    ...printed,
    ...grants.map(() => ({
      timing: "confront" as const,
      text: "Celestial Ball allows the attacker to exhaust a front-row card to keep delving.",
    })),
  ];
}

/** Location, timing and the moment's shard cost are enforced by the calling engine. */
export function canUseAbility(
  state: GameState,
  seat: Seat,
  card: Card,
  index: number,
  knowledge: Knowledge = "controller",
): boolean {
  if (!definition(card).abilities?.[index]) return !!activeAbilities(state, seat, card)[index];
  const owner = state.players[seat];
  const opponent = state.players[rival(seat)];
  if (definition(card).cache && index === 0) return true;
  switch (card.def) {
    case "PRC-001":
      return !card.exhausted && owner.network.length > 0 && opponent.council.length > 0;
    case "PRC-003":
      return !card.exhausted && readyFront(state, seat) > readyFront(state, rival(seat));
    case "PRC-005":
      return !card.exhausted && owner.heat < state.players[rival(seat)].heat;
    case "PRC-008":
      return !card.exhausted;
    case "PRC-013":
      return !card.exhausted && opponent.network.length > 0;
    case "PRC-016":
      return !card.exhausted && owner.seeker.exhausted;
    case "PRC-019":
      return !card.exhausted && stageable(state, seat, knowledge);
    case "PRC-026":
      return !card.exhausted && owner.council.length > 0;
    case "PRC-027":
      return slotOf(state, seat, card) >= 0 && opponent.grid.some(Boolean);
    case "PRC-029":
      return !card.exhausted && owner.council.length > 0 && state.delve?.attacker === seat;
    case "PRC-034":
    case "PRC-069":
      return opponent.network.length > 0;
    case "PRC-047":
      return card.tokens > 0 && opponent.network.length > 0;
    case "PRC-090":
      return card.tokens > 0;
    case "PRC-112":
      return !card.exhausted && owner.council.length <= 3;
    case "PRC-017":
      return slotOf(state, seat, card) >= 0;
    case "PRC-030":
      return (index !== 0 || !card.exhausted) && opponent.shards > 0;
    case "PRC-070":
      return opponent.shards > 0;
    case "PRC-074":
      return index === 0 || slotOf(state, seat, card) >= 0;
    case "PRC-086":
      return !card.exhausted && !!state.delve && !state.delve.outside;
    case "PRC-096":
      return (
        !card.exhausted &&
        state.delve?.attacker === seat &&
        state.delve.row === 3 &&
        state.delve.district === "network"
      );
    case "PRC-114":
      return !card.exhausted && opponent.shards > 0;
    case "PRC-153":
      return (
        state.delve?.attacker === seat &&
        state.delve.row === 3 &&
        owner.heat > 0 &&
        owner.grid.some((entry, i) => i % 3 === 1 && entry && !entry.exhausted)
      );
    case "PRC-160": {
      const d = state.delve;
      return (
        !!d &&
        d.attacker === rival(seat) &&
        d.row < 3 &&
        !!owner.grid[d.row * 3 + districts.indexOf(d.district)] &&
        owner.shards < opponent.shards
      );
    }
    case "PRC-164":
      return opponent.shards > 0;
    case "PRC-143":
      return state.players.some((p) => p.heat > 0 || p.network.length > 0);
    case "PRC-144":
      return owner.network.length > 0 && owner.grid.some((c) => c?.forged);
    case "PRC-004":
      return !card.exhausted && opponent.network.length > 0;
    case "PRC-022":
      return (
        owner.council.length > opponent.council.length &&
        (index === 0 ? !card.exhausted : opponent.council.length > 0 || opponent.network.length > 0)
      );
    case "PRC-038":
      return (
        owner.shards > 0 &&
        opponent.council.length > 0 &&
        (index === 0 || slotOf(state, seat, card) >= 0)
      );
    case "PRC-039":
      return index === 0 ? owner.archives.length >= 3 : owner.network.length > 0;
    case "PRC-044":
      return card.tokens > 0;
    case "PRC-061": {
      const slot = slotOf(state, seat, card);
      return slot >= 0 && owner.grid.some((c, i) => c && !c.forged && adjacent(i, slot));
    }
    case "PRC-067":
      return index === 0 || slotOf(state, seat, card) >= 0;
    case "PRC-071":
      return owner.shards < opponent.shards;
    case "PRC-075":
      return owner.heat >= 2 && opponent.shards > 0;
    case "PRC-088":
      return !card.exhausted && card.tokens > 0 && owner.seeker.exhausted;
    case "PRC-095":
      return (
        !card.exhausted &&
        card.tokens > 0 &&
        state.delve?.attacker === seat &&
        state.delve.row === 3 &&
        opponent.network.length > 0
      );
    case "PRC-103":
      return owner.heat > 0;
    case "PRC-117":
      return !card.exhausted;
    case "PRC-118":
      return !card.exhausted && owner.heat >= 2;
    case "PRC-128":
      return owner.network.length >= 2;
    case "PRC-136":
      return opponent.network.length > 0;
    case "PRC-149":
      return !!state.delve && !state.delve.outside && opponent.heat > 0 && opponent.shards > 0;
    case "PRC-151":
      return owner.heat + 2 <= opponent.heat;
    case "PRC-006":
      return (
        !card.exhausted &&
        owner.council.length > 0 &&
        gridTargets(state, seat, "unforged").length > 0
      );
    case "PRC-023":
      return index === 0
        ? gridTargets(state, seat, "three").length > 0 ||
            gridTargets(state, rival(seat), "three").length > 0
        : slotOf(state, seat, card) >= 0 &&
            gridTargets(state, rival(seat), "exhaustOrUnforge").length > 0;
    case "PRC-031":
      return (
        !card.exhausted &&
        state.delve?.attacker === seat &&
        state.delve.row === 3 &&
        stageable(state, seat, knowledge)
      );
    case "PRC-032":
      return (
        !card.exhausted &&
        owner.shards > 0 &&
        gridTargets(state, seat, "others", card.id).length >= 2
      );
    case "PRC-048":
      return card.tokens > 0 && (owner.network.length > 0 || stageable(state, seat, knowledge));
    case "PRC-060":
      return index === 0
        ? state.players.some((p) => p.grid.some((c) => c && !c.forged))
        : slotOf(state, seat, card) >= 0;
    case "PRC-064":
      return index === 0 || (owner.council.length > 0 && opponent.grid.some((c) => c?.forged));
    case "PRC-073":
      return index === 0
        ? gridTargets(state, seat, "others", card.id).length >= 2
        : slotOf(state, seat, card) >= 0 && opponent.grid.filter(Boolean).length >= 2;
    case "PRC-102":
    case "PRC-138":
      return stageable(state, seat, knowledge);
    case "PRC-106":
      return card.exhausted;
    case "PRC-108":
      return !card.exhausted;
    case "PRC-113":
      return owner.grid.filter(Boolean).length > 1;
    case "PRC-145":
      return gridTargets(state, seat, "affordable").length > 0;
    case "PRC-146":
    case "PRC-163":
      return owner.grid.some(Boolean);
    case "PRC-158":
      return owner.grid.filter(Boolean).length >= 2;
    case "PRC-020":
      return index === 0
        ? !card.exhausted &&
            state.delve?.attacker === seat &&
            state.delve.row === 3 &&
            state.delve.district === "network"
        : exhaustible(state, seat, "front").length > 0;
    case "PRC-021":
      return !card.exhausted && state.players.some((p) => p.network.length > 0);
    case "PRC-045":
      return card.tokens > 0;
    case "PRC-052":
      return index === 0 || exhaustible(state, rival(seat), "source").length > 0;
    case "PRC-059":
      return index === 0
        ? opponent.council.length >= 2 || opponent.network.length > 0
        : slotOf(state, seat, card) >= 0 && state.players.some((p) => p.network.length > 0);
    case "PRC-062":
      return owner.heat > 0 && exhaustible(state, seat, "unforged").length > 0;
    case "PRC-076":
      return opponent.grid.filter(Boolean).length >= 2;
    case "PRC-104":
      return !card.exhausted && exhaustible(state, seat, "unforged").length > 0;
    case "PRC-119": {
      const d = state.delve;
      if (!d || d.attacker === seat || d.row === 3 || card.exhausted || !opponent.shards)
        return false;
      const slot = d.row * 3 + districts.indexOf(d.district);
      return !!owner.grid[slot]?.forged && adjacent(slot, slotOf(state, seat, card));
    }
    case "PRC-002":
      return !card.exhausted && gridTargets(state, seat, "unforged").length > 0;
    case "PRC-011":
      return index === 0 ? !card.exhausted && owner.council.length > 0 : owner.scrap.length > 0;
    case "PRC-037":
      return owner.archives.length > 0 || owner.network.length > 0;
    case "PRC-053":
      return opponent.grid.some(Boolean);
    case "PRC-058":
      return opponent.council.length > 0;
    case "PRC-065":
      return index === 0
        ? owner.network.length > 0 || owner.scrap.some(canRecycle)
        : owner.scrap.length > 0;
    case "PRC-077":
      return !card.exhausted && owner.archives.length > 0;
    case "PRC-080":
      return !card.exhausted && (owner.network.length > 0 || owner.council.length > 0);
    case "PRC-082":
      return !card.exhausted && owner.council.length > 0;
    case "PRC-083":
      return !card.exhausted && owner.scrap.length > 0;
    case "PRC-109":
      return (
        !card.exhausted &&
        owner.heat > 0 &&
        owner.council.length > 0 &&
        state.delve?.attacker === seat &&
        state.delve.row === 3 &&
        state.delve.district === "council"
      );
    case "PRC-110":
      return !card.exhausted && gridTargets(state, seat, "tiredSource").length > 0;
    case "PRC-125":
      return owner.archives.length > 0;
    case "PRC-130":
      return [...owner.archives, ...owner.council].some((c) => definition(c).type === "agent");
    case "PRC-134":
      return owner.heat > 0 && owner.grid.some(Boolean);
    case "PRC-137":
      return readyFront(state, seat) > 0;
    case "PRC-139":
      return archiveSlots(state, seat).length > 0;
    case "PRC-140":
      return paymentTotal(state, seat, "count") >= 3;
    case "PRC-150":
      return owner.network.length > 0 || owner.council.length > 1;
    case "PRC-152":
      return (
        exhaustible(state, seat, "unforged").length > 0 &&
        gridTargets(state, rival(seat), "four").length > 0
      );
    case "PRC-012":
      return !card.exhausted && owner.archives.length > 0 && state.delve?.attacker === rival(seat);
    case "PRC-018":
      return !card.exhausted && state.players.some((p) => p.network.length > 0);
    case "PRC-028":
      return index === 0
        ? !card.exhausted &&
            owner.oncePerRound?.[card.def] !== state.round &&
            owner.scrap.some((c) => c.id === state.event?.cardId)
        : owner.scrap.some((c) => definition(c).type === "moment");
    case "PRC-042":
      return (
        state.delve?.attacker === rival(seat) &&
        !state.delve.outside &&
        slotOf(state, seat, card) !== state.delve.row * 3 + districts.indexOf(state.delve.district)
      );
    case "PRC-049":
      return opponent.network.length > 0;
    case "PRC-084": {
      const d = state.delve;
      if (!d || d.attacker === seat || d.row === 3 || card.exhausted) return false;
      const slot = d.row * 3 + districts.indexOf(d.district);
      return !!owner.grid[slot] && adjacent(slot, slotOf(state, seat, card));
    }
    case "PRC-085": {
      const d = state.delve;
      return (
        !card.exhausted &&
        owner.archives.length >= 2 &&
        d?.attacker === seat &&
        d.row < 3 &&
        !!opponent.grid[d.row * 3 + districts.indexOf(d.district)]
      );
    }
    case "PRC-094":
      return !card.exhausted;
    case "PRC-120":
      return !card.exhausted && state.delve?.attacker === seat;
    case "PRC-162":
      return !owner.seeker.exhausted && state.delve?.attacker === seat;
    case "PRC-007":
      return !card.exhausted && owner.shards < opponent.shards;
    case "PRC-040":
      return !card.exhausted;
    case "PRC-041":
      return opponent.council.length > 0;
    case "PRC-087":
      return !card.exhausted && owner.network.length > 0;
    case "PRC-100":
      return state.players.some((p) => p.network.length > 0);
    case "PRC-131":
      return owner.archives.length > 0;
    case "PRC-142":
      return paymentTotal(state, seat, "barrier") >= 6;
    case "PRC-025":
      return index === 0 ? !card.exhausted : state.players.some((p) => p.network.length > 0);
    case "PRC-036":
      return state.delve?.row === 3 && owner.shards > 0;
    case "PRC-043":
      return opponent.council.length > 0 && (index === 0 || slotOf(state, seat, card) >= 0);
    case "PRC-054":
      return index === 0
        ? slotOf(state, seat, card) === 4 && stageable(state, seat, knowledge)
        : slotOf(state, seat, card) >= 0 && owner.network.length > 0;
    case "PRC-081":
    case "PRC-105":
      return !card.exhausted;
    case "PRC-091":
      return (
        !card.exhausted &&
        !!state.delve?.remaining &&
        opponent.network.length > 0 &&
        !state.delve.bottomFirst
      );
    case "PRC-121":
    case "PRC-141":
      return owner.network.length > 0;
    case "PRC-126":
      return opponent.council.length > 0;
    case "PRC-009":
      return !card.exhausted && owner.archives.length > 0;
    case "PRC-014":
      return index === 1
        ? owner.network.length > 0
        : !card.exhausted && owner.oncePerRound?.[card.def] !== state.round;
    case "PRC-015":
    case "PRC-092":
    case "PRC-115":
      return !card.exhausted;
    case "PRC-035":
      return owner.network.length > 0;
    case "PRC-093":
      return !card.exhausted && card.tokens > 0;
    case "PRC-123":
      return opponent.network.length > 0;
    default:
      return true;
  }
}
