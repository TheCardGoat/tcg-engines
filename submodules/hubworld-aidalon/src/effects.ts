import { canRecycle, shuffleInto } from "./cards/zone-choices";
import { combinedScrap } from "./cards/payments";
import { setChoice } from "./cards/choices";
import { archiveTop, definition, discard, draw, randomIndex, rival } from "./table";
import { districts, type Card, type GameState, type Seat } from "./types";
import { activeAbilities } from "./cards/requirements";
import { slotOf } from "./cards/modifiers";

export { activeAbilities, canUseAbility, type Knowledge } from "./cards/requirements";
export { canFulfillCipher, payCipher } from "./cards/ciphers";
export { reactionEligible } from "./cards/reactions";
export { abilityChoiceMoves, abilityPrompt, applyAbilityChoice } from "./cards/choices";
export {
  collectShards,
  effectiveBarrier,
  effectiveScrap,
  shardCollectionValue,
} from "./cards/modifiers";

function archiveFromBottom(state: GameState, seat: Seat, count: number) {
  for (const card of state.players[seat].network.slice(-count).reverse())
    discard(state, seat, card, "archive");
}

function archiveRandom(state: GameState, seat: Seat, count = 1) {
  const { council } = state.players[seat];
  for (let i = 0; i < count && council.length; i++) {
    discard(state, seat, council[randomIndex(state, council.length)], "archive");
  }
}

export function resolveAbility(state: GameState, seat: Seat, card: Card, index: number): boolean {
  const player = state.players[seat];
  const other = rival(seat);
  const opponent = state.players[other];
  if (!definition(card).abilities?.[index] && activeAbilities(state, seat, card)[index]) {
    return setChoice(
      state,
      { kind: "exhaust", filter: "front", owner: other, decline: "end" },
      other,
    );
  }
  const cache = definition(card).cache;
  if (cache && index === 0) {
    card.tokens += cache;
    return true;
  }
  switch (card.def) {
    case "PRC-001":
      card.exhausted = true;
      archiveTop(state, seat);
      archiveRandom(state, other);
      break;
    case "PRC-003":
      card.exhausted = true;
      opponent.heat++;
      break;
    case "PRC-005":
      card.exhausted = true;
      player.shards += 2;
      draw(state, seat);
      break;
    case "PRC-008":
      card.exhausted = true;
      player.heat++;
      player.shards += 2;
      draw(state, seat);
      break;
    case "PRC-013":
      card.exhausted = true;
      archiveFromBottom(state, other, 2);
      break;
    case "PRC-088":
      card.tokens--;
      card.exhausted = true;
      player.seeker.exhausted = false;
      break;
    case "PRC-016":
      card.exhausted = true;
      player.seeker.exhausted = false;
      break;
    case "PRC-019":
      card.exhausted = true;
      return setChoice(state, { kind: "stage", placements: [] }, seat);
    case "PRC-026":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveToShift" }, seat);
    case "PRC-027":
      if (opponent.grid.some(Boolean)) return setChoice(state, { kind: "bounceRival" }, seat);
      break;
    case "PRC-029":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveToRedirect" }, seat);
    case "PRC-033":
      if (index === 1) player.shards++;
      else if (opponent.grid.some((c) => c?.forged && !c.exhausted))
        return setChoice(state, { kind: "gate" }, other);
      else player.shards += 2;
      break;
    case "PRC-034":
      archiveFromBottom(state, other, slotOf(state, seat, card) >= 0 ? 4 : 2);
      break;
    case "PRC-047":
      card.tokens--;
      archiveTop(state, other);
      break;
    case "PRC-055": {
      const bonuses = (state.delve!.barrierBonuses ??= {});
      bonuses[card.id] = (bonuses[card.id] ?? 0) + 2;
      break;
    }
    case "PRC-069":
      if (opponent.network.length) return setChoice(state, { kind: "catwalk" }, seat);
      break;
    case "PRC-090":
      card.tokens--;
      player.shards++;
      break;
    case "PRC-112":
      card.exhausted = true;
      player.shards += 3;
      break;
    case "PRC-122":
      // A previous reaction may have removed the staged card. The opponent
      // cannot discover it, so resolve the remaining printed effect.
      if (!player.grid.some((c) => c?.id === state.event?.cardId && !c?.forged)) {
        player.shards += 3;
        break;
      }
      return setChoice(state, { kind: "discoverStaged" }, other);
    case "PRC-135":
      player.shards += 3;
      break;
    case "PRC-017":
      player.shards += 4;
      break;
    case "PRC-074":
      player.actions += index === 0 ? 1 : 2;
      break;
    case "PRC-086":
      card.exhausted = true;
      discard(state, seat, card, "archive");
      state.effectRequest = { type: "endDelve" };
      break;
    case "PRC-096":
      card.exhausted = true;
      opponent.heat++;
      break;
    case "PRC-147":
      player.shards += 4;
      draw(state, seat);
      break;
    case "PRC-153":
      return setChoice(state, { kind: "transferHeat" }, seat);
    case "PRC-030":
    case "PRC-075":
    case "PRC-070":
    case "PRC-114":
    case "PRC-160":
    case "PRC-164": {
      if (card.def === "PRC-114" || (card.def === "PRC-030" && index === 0)) card.exhausted = true;
      const stolen = Math.min(card.def === "PRC-164" ? 2 : 1, opponent.shards);
      player.shards += stolen;
      opponent.shards -= stolen;
      break;
    }
    case "PRC-143":
      return setChoice(state, { kind: "cool" }, seat);
    case "PRC-144":
      return setChoice(state, { kind: "unforge" }, seat);
    case "PRC-154":
      opponent.heat++;
      break;
    case "PRC-004":
    case "PRC-095":
      if (card.def === "PRC-095") card.tokens--;
      card.exhausted = true;
      archiveTop(state, other);
      break;
    case "PRC-022":
      if (index === 0) {
        player.shards += 3;
        card.exhausted = true;
      } else {
        archiveRandom(state, other);
        archiveTop(state, other);
      }
      break;
    case "PRC-038":
      player.shards--;
      archiveRandom(state, other, index === 0 ? 1 : 2);
      break;
    case "PRC-039":
      if (index === 1) archiveTop(state, seat);
      player.shards += index === 0 ? 2 : 3;
      break;
    case "PRC-044":
      card.tokens--;
      player.shards += 2;
      break;
    case "PRC-056":
      player.shards++;
      break;
    case "PRC-061":
      player.shards += 2;
      break;
    case "PRC-067":
      player.heat++;
      opponent.heat += index === 0 ? 1 : 2;
      break;
    case "PRC-071":
      opponent.heat++;
      break;
    case "PRC-103":
      player.heat--;
      break;
    case "PRC-117":
    case "PRC-157":
      if (card.def === "PRC-117") card.exhausted = true;
      player.actions++;
      break;
    case "PRC-118":
      card.exhausted = true;
      player.shards += 2;
      break;
    case "PRC-128":
      archiveTop(state, seat, 2);
      player.shards += 2;
      break;
    case "PRC-136":
      archiveTop(state, other, 2);
      break;
    case "PRC-149":
      opponent.heat--;
      opponent.shards = Math.max(0, opponent.shards - 3);
      break;
    case "PRC-151":
      player.shards += 5;
      break;
    case "PRC-159":
      player.heat++;
      player.shards += 4;
      draw(state, seat);
      break;
    case "PRC-006":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveForShift", owner: seat, filter: "unforged" }, seat);
    case "PRC-023":
      return setChoice(
        state,
        index === 0
          ? { kind: "grid", order: "unforge", filter: "three" }
          : { kind: "grid", order: "unforgeExhaust", owner: other, filter: "exhaustOrUnforge" },
        seat,
      );
    case "PRC-031":
    case "PRC-102":
      if (card.def === "PRC-031") card.exhausted = true;
      return setChoice(state, { kind: "stage", max: 1, placements: [] }, seat);
    case "PRC-032":
      card.exhausted = true;
      player.shards--;
      return setChoice(state, { kind: "grid", order: "swap", owner: seat, filter: "others" }, seat);
    case "PRC-048":
      card.tokens--;
      draw(state, seat);
      if (player.council.length)
        return setChoice(state, { kind: "stage", max: 1, placements: [], optional: true }, seat);
      break;
    case "PRC-057":
    case "PRC-108":
      if (card.def === "PRC-108") card.exhausted = true;
      return setChoice(state, { kind: "shift" }, seat);
    case "PRC-060":
      return setChoice(
        state,
        { kind: "grid", order: "shift", filter: index === 0 ? "unforged" : undefined },
        seat,
      );
    case "PRC-064":
      if (index === 0) return setChoice(state, { kind: "shift" }, seat);
      return setChoice(state, { kind: "archiveForShift", owner: other, filter: "forged" }, seat);
    case "PRC-073":
      return setChoice(
        state,
        {
          kind: "grid",
          order: "swap",
          owner: index === 0 ? seat : other,
          filter: index === 0 ? "others" : undefined,
        },
        seat,
      );
    case "PRC-106":
      card.exhausted = false;
      break;
    case "PRC-113":
      return setChoice(
        state,
        { kind: "grid", owner: seat, order: "swap", from: slotOf(state, seat, card) },
        seat,
      );
    case "PRC-138":
      return setChoice(state, { kind: "stage", max: 3, placements: [] }, seat);
    case "PRC-145":
      return setChoice(
        state,
        { kind: "grid", owner: seat, order: "forge", filter: "affordable" },
        seat,
      );
    case "PRC-146":
      return setChoice(state, { kind: "grid", owner: seat, order: "shift" }, seat);
    case "PRC-158":
      return setChoice(state, { kind: "grid", owner: seat, order: "swap" }, seat);
    case "PRC-163":
      return setChoice(state, { kind: "returnStage" }, seat);
    case "PRC-020":
      if (index === 1)
        return setChoice(
          state,
          { kind: "exhaust", filter: "front", owner: seat, reward: "giveHeat" },
          seat,
        );
      card.exhausted = true;
      opponent.heat++;
      break;
    case "PRC-021":
      card.exhausted = true;
      return setChoice(state, { kind: "drawFor", count: 1 }, seat);
    case "PRC-045":
      card.tokens--;
      return setChoice(
        state,
        { kind: "exhaust", filter: "obstacle", owner: other, decline: "end" },
        other,
      );
    case "PRC-051":
      return setChoice(
        state,
        { kind: "exhaust", filter: "network", owner: other, decline: "end" },
        other,
      );
    case "PRC-052":
      return setChoice(
        state,
        {
          kind: "exhaust",
          filter: "source",
          owner: other,
          decline: index === 0 ? "heat" : undefined,
        },
        index === 0 ? other : seat,
      );
    case "PRC-059":
      if (index === 1) return setChoice(state, { kind: "drawFor", count: 4 }, seat);
      return setChoice(state, { kind: "archiveOrDraw" }, other);
    case "PRC-062":
      return setChoice(
        state,
        { kind: "exhaust", filter: "unforged", owner: seat, reward: "cool" },
        seat,
      );
    case "PRC-063":
      return setChoice(state, { kind: "spendAction" }, other);
    case "PRC-066":
      return setChoice(
        state,
        { kind: "exhaust", filter: "back", owner: other, decline: "heat" },
        other,
      );
    case "PRC-068":
      return setChoice(state, combinedScrap("end"), other);
    case "PRC-076":
      return setChoice(state, { kind: "grid", order: "swap", owner: other }, seat);
    case "PRC-104":
      card.exhausted = true;
      return setChoice(
        state,
        { kind: "exhaust", owner: seat, filter: "unforged", reward: "threeShards" },
        seat,
      );
    case "PRC-119":
      card.exhausted = true;
      player.shards++;
      opponent.shards--;
      break;
    case "PRC-002":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveGrid", follow: "shuffle" }, seat);
    case "PRC-011":
      if (index === 1) return setChoice(state, { kind: "recover", destination: "archives" }, seat);
      card.exhausted = true;
      return setChoice(state, { kind: "archiveCouncil", follow: "draw" }, seat);
    case "PRC-037":
      if (player.archives.length)
        return setChoice(
          state,
          { kind: "shuffleInto", from: "archives", count: 1, draw: true },
          seat,
        );
      draw(state, seat);
      break;
    case "PRC-053":
      return setChoice(state, { kind: "archiveGrid", follow: "network" }, other);
    case "PRC-058":
      shuffleInto(state, other, [opponent.council[randomIndex(state, opponent.council.length)]]);
      break;
    case "PRC-065":
      if (index === 1) {
        discard(state, seat, card, "scrap");
        return setChoice(state, { kind: "recover", destination: "council" }, seat);
      }
      if (player.scrap.some(canRecycle))
        return setChoice(state, { kind: "shuffleInto", from: "scrap", count: 1, draw: true }, seat);
      draw(state, seat);
      break;
    case "PRC-077":
      card.exhausted = true;
      discard(state, seat, card, "scrap");
      return setChoice(state, { kind: "shuffleInto", from: "archives", count: 1 }, seat);
    case "PRC-080":
      card.exhausted = true;
      draw(state, seat, 2);
      return setChoice(state, { kind: "archiveCouncil", follow: "none" }, seat);
    case "PRC-082":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveCouncil", follow: "gain" }, seat);
    case "PRC-083":
      card.exhausted = true;
      return setChoice(state, { kind: "recover", destination: "archives" }, seat);
    case "PRC-109":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveCouncil", follow: "transfer" }, seat);
    case "PRC-110":
      card.exhausted = true;
      discard(state, seat, card, "archive");
      return setChoice(
        state,
        { kind: "grid", owner: seat, order: "ready", filter: "tiredSource" },
        seat,
      );
    case "PRC-125":
      return setChoice(state, { kind: "scrapArchive", gain: 4 }, seat);
    case "PRC-130":
      return setChoice(state, { kind: "showAgent" }, seat);
    case "PRC-134":
      return setChoice(state, { kind: "archiveGrid", follow: "cool" }, seat);
    case "PRC-137":
      return setChoice(
        state,
        { kind: "exhaust", filter: "front", owner: seat, reward: "fourShards" },
        seat,
      );
    case "PRC-139":
      return setChoice(state, { kind: "archiveGrid", follow: "exhaust" }, seat);
    case "PRC-140":
      return setChoice(
        state,
        { kind: "exhaustTotal", value: "count", minimum: 3, marked: [] },
        seat,
      );
    case "PRC-150":
      draw(state, seat, 2);
      return setChoice(
        state,
        { kind: "shuffleInto", from: "council", count: player.council.length >= 2 ? 2 : 1 },
        seat,
      );
    case "PRC-152":
      return setChoice(state, { kind: "payForUnforge" }, seat);
    case "PRC-012":
      card.exhausted = true;
      return setChoice(state, { kind: "scrapToRedirect" }, seat);
    case "PRC-018":
      card.exhausted = true;
      return setChoice(state, { kind: "archiveEnds" }, seat);
    case "PRC-028":
      if (index === 1) return setChoice(state, { kind: "shuffleMoment" }, seat);
      (player.oncePerRound ??= {})[card.def] = state.round;
      card.exhausted = true;
      shuffleInto(state, seat, [player.scrap.find((c) => c.id === state.event?.cardId)!]);
      break;
    case "PRC-042":
    case "PRC-084": {
      if (card.def === "PRC-084") card.exhausted = true;
      const slot = slotOf(state, seat, card);
      state.effectRequest = {
        type: "redirect",
        district: districts[slot % 3],
        row: Math.floor(slot / 3),
      };
      break;
    }
    case "PRC-049":
      archiveTop(state, other, 2);
      break;
    case "PRC-085":
      card.exhausted = true;
      return setChoice(state, { kind: "scrapToAvoid" }, seat);
    case "PRC-094":
      card.exhausted = true;
      player.shards += 2;
      break;
    case "PRC-098":
      player.actions++;
      break;
    case "PRC-120":
      card.exhausted = true;
      player.heat++;
      return setChoice(state, { kind: "redirect" }, seat);
    case "PRC-162":
      player.seeker.exhausted = true;
      return setChoice(state, { kind: "redirect" }, seat);
    case "PRC-007":
      card.exhausted = true;
      player.shards++;
      opponent.shards--;
      break;
    case "PRC-040":
      card.exhausted = true;
      return setChoice(state, { kind: "redirect", gridsOnly: true }, seat);
    case "PRC-041":
      return setChoice(state, { kind: "splitCouncil", first: [] }, other);
    case "PRC-087":
      card.exhausted = true;
      return setChoice(state, { kind: "seeTop", owner: seat, assembly: true }, seat);
    case "PRC-100":
      return setChoice(state, { kind: "inspectNetwork" }, seat);
    case "PRC-129":
      state.effectRequest = {
        type: "redirect",
        row: state.delve!.row,
        district: state.delve!.district,
      };
      break;
    case "PRC-131":
      return setChoice(state, { kind: "scrapArchive", archivePassed: true }, seat);
    case "PRC-142":
      return setChoice(
        state,
        { kind: "exhaustTotal", value: "barrier", minimum: 6, marked: [] },
        seat,
      );
    case "PRC-025":
      if (index === 1) return setChoice(state, { kind: "drawFor", count: 2 }, seat);
      card.exhausted = true;
      state.delve!.remaining += 2;
      break;
    case "PRC-036":
      player.shards--;
      return setChoice(state, { kind: "stageDiscovered" }, seat);
    case "PRC-043":
      state.effectRequest = { type: "discoverCouncil", owner: other, count: index === 0 ? 1 : 2 };
      break;
    case "PRC-054":
      if (index === 0)
        return setChoice(state, { kind: "stage", placements: [], max: 1, forged: true }, seat);
      return setChoice(state, { kind: "search" }, seat);
    case "PRC-081":
    case "PRC-105":
      card.exhausted = true;
      state.delve!.remaining++;
      if (card.def === "PRC-081") draw(state, seat);
      break;
    case "PRC-091":
      card.exhausted = true;
      state.delve!.bottomFirst = true;
      break;
    case "PRC-121":
      return setChoice(state, { kind: "search", filter: "agent" }, seat);
    case "PRC-126":
      state.effectRequest = { type: "discoverCouncil", owner: other, count: 1 };
      break;
    case "PRC-141":
      return setChoice(state, { kind: "search", filter: "source" }, seat);
    case "PRC-148":
      state.delve!.remaining += 2;
      break;
    case "PRC-161":
      discard(state, other, state.delve!.engaged!, "archive");
      draw(state, seat);
      break;
    case "PRC-009":
      card.exhausted = true;
      return setChoice(state, { kind: "scrapArchive", guard: true }, seat);
    case "PRC-014":
    case "PRC-127":
      if (card.def === "PRC-014") {
        if (index === 1) return setChoice(state, { kind: "search" }, seat);
        card.exhausted = true;
        (player.oncePerRound ??= {})[card.def] = state.round;
      }
      state.effectRequest = { type: "repeat", index: state.event!.abilityIndex! };
      break;
    case "PRC-015":
    case "PRC-132":
    case "PRC-155": {
      if (card.def === "PRC-015") card.exhausted = true;
      const d = state.delve!;
      d.engagementScrap = (d.engagementScrap ?? 0) + (card.def === "PRC-155" ? 3 : -2);
      break;
    }
    case "PRC-035":
    case "PRC-092":
    case "PRC-093":
    case "PRC-133": {
      if (card.def === "PRC-035") archiveTop(state, seat);
      if (card.def === "PRC-092" || card.def === "PRC-093") card.exhausted = true;
      if (card.def === "PRC-093") card.tokens--;
      const d = state.delve!;
      d.engagementBarrier =
        (d.engagementBarrier ?? 0) + (card.def === "PRC-092" ? -2 : card.def === "PRC-093" ? 2 : 3);
      break;
    }
    case "PRC-115":
    case "PRC-156":
      if (card.def === "PRC-115") card.exhausted = true;
      state.event!.canceled = true;
      break;
    case "PRC-123":
      archiveFromBottom(state, other, 2);
      break;
    case "PRC-124":
      return setChoice(state, { kind: "payOrAvoid" }, other);
    default:
      throw new Error(`Unknown ability on ${card.def}`);
  }
  return true;
}
