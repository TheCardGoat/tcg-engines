import { canSecure, capturePlans, planValue } from "./delve-plan";
import {
  districts,
  type CardDefinition,
  type CardView,
  type District,
  type GameView,
  type Move,
  type PlayerView,
} from "./types";

function handValue(card: CardDefinition): number {
  if (card.id === "PRC-089" || card.id === "PRC-112") return 7;
  if (card.id === "PRC-135" || card.id === "PRC-154") return 6;
  if (card.type === "source") return 4;
  if (card.type === "obstacle") return card.cost === 0 ? 4 : 3;
  return card.type === "agent" ? 2 : 1;
}

// Agents in Council and Archives are vulnerable, so favor an economy that can
// pay scrap costs and give the bot choices on several district paths.
function stageValue(card: CardDefinition, slot: number, us: PlayerView): number {
  const occupying = us.grid[slot];
  if (occupying) return occupying.forged && occupying.definition?.type === "agent" ? -100 : -15;
  const economy = us.grid.reduce((n, c) => n + (c?.definition?.collectShards ?? 0), 0);
  const same = us.grid.some((c) => c?.definition?.id === card.id);
  if (same && card.unique) return -10;
  const guards = us.grid.filter(
    (c, i) => i % 3 === slot % 3 && c?.definition?.barrier !== undefined,
  ).length;
  const front = slot < 3;
  let points = 35;
  if (card.collectShards) points += economy === 0 ? 34 : economy === 1 ? 17 : 1;
  if (card.id === "PRC-089" && slot % 3 === 1) points += 11;
  if (card.id === "PRC-112" && us.council.length < 5) points += 13;
  if (card.type === "obstacle") {
    points += 12 + (front ? 4 : 0) - 6 * guards;
    if (slot % 3 === 2 && guards === 0) points += 27;
    if (card.id === "PRC-034" && slot % 3 === 2 && guards === 0) points += 15;
  }
  // A grid agent can be targeted every turn. Prefer a hidden Council agent
  // to an exposed economy card, especially in the front row.
  if (card.type === "agent") points -= (front ? 60 : 38) - 4 * guards;
  if (card.type === "source" && !front) points += 3;
  if (slot === 0) {
    // One unexhausted card here pays either the front-row or Archives-path cipher.
    points += 31;
    if (!card.collectShards && !card.collectCards) points += 7;
  }
  if (slot === 3 && !us.grid[3] && us.grid[0]?.exhausted) points += 9;
  if (slot % 3 === 1 || slot % 3 === 2) points += 2;
  return points - (card.cost ?? 0);
}

// Each Prime Collective deck has one copy of each agent. Once secured,
// its cipher no longer needs a ready card on subsequent delves.
function stillInPlay(us: PlayerView, id: string): boolean {
  return !us.score.some((card) => card.definition?.id === id);
}

function collectSpendsCipher(view: GameView, source: CardView): boolean {
  const us = view.players[view.actor];
  if (!us.actions && view.delve?.attacker !== view.actor) return false;
  if (source.id === us.seeker.id) return stillInPlay(us, "PRC-016");
  const slot = us.grid.findIndex((card) => card?.id === source.id);
  if (slot < 0) return false;
  const otherReady = (card: CardView | null) => card && card.id !== source.id && !card.exhausted;
  return (
    (slot < 3 && stillInPlay(us, "PRC-019") && !us.grid.slice(0, 3).some(otherReady)) ||
    (slot % 3 === 0 &&
      stillInPlay(us, "PRC-013") &&
      !us.grid.some((card, index) => index % 3 === 0 && otherReady(card)))
  );
}

function affordableAgent(card: CardDefinition, us: PlayerView, shards: number): boolean {
  return card.type === "agent" && canSecure(card, us) && shards >= (card.scrap ?? 0);
}

// Evaluate the same discretionary purchase when choosing a path and at the breach.
// The capture planner separately prioritizes known agents worth paying extra for.
function buyHeat(district: District, them: PlayerView, shards: number): boolean {
  const cost = them.heat + 1;
  const count = district === "network" ? them.networkCount : them[district].length;
  if (count <= them.heat || shards < cost) return false;
  if (district === "archives" || !them.heat) return true;
  return them.heat < 5 && shards - cost >= 3;
}

function delveValue(district: District, v: GameView): number {
  const us = v.players[v.actor],
    them = v.players[v.actor === 0 ? 1 : 0];
  const column = districts.indexOf(district);
  const districtCount = district === "network" ? them.networkCount : them[district].length;
  let barriers = 0,
    exposedAgents = 0,
    unknown = 0;
  them.grid.forEach((card, i) => {
    if (!card || i % 3 !== column) return;
    if (!card.definition) {
      unknown++;
      return;
    }
    const barrier = card.barrierCost ?? card.definition.barrier ?? 0;
    if (
      card.definition.type === "agent" &&
      canSecure(card.definition, us) &&
      us.shards - barriers >= (card.scrapCost ?? card.definition.scrap ?? 0) + barrier
    )
      exposedAgents++;
    if (card.forged && !card.exhausted) barriers += barrier;
  });
  const available = us.shards - barriers;
  if (available < 0 && !exposedAgents && !unknown) return 7;
  const paid = buyHeat(district, them, available);
  const reach = Math.min(districtCount, them.heat + Number(paid));
  const budget = available - (paid ? them.heat + 1 : 0);
  const known = district === "network" ? them.knownNetwork : them.knownDistricts?.[district];
  // Network returns the same prefix. Council and Archives shuffle, so each
  // discovery has the same marginal probability of being a new face.
  const seen =
    district === "network"
      ? Math.min(reach, known?.length ?? 0)
      : (reach * (known?.length ?? 0)) / Math.max(1, districtCount);
  const fresh = reach - seen;
  let value = 45 + 6 * fresh - 4 * seen;
  value += exposedAgents * 16 - barriers * 3;
  if (us.score.length === 2) value += 6;
  if (!fresh && !exposedAgents && !unknown) value -= 50;
  if (district !== "archives" && budget < 3) value -= 10;
  if (district === "archives") value += Math.min(4, districtCount) - 4;
  if (district === "network") {
    if (reach && us.council.some((card) => card.definition?.id === "PRC-135") && us.shards < 7)
      value += 18;
  }
  if (exposedAgents && us.score.length >= 2) value += 35;
  return value;
}

function abilityValue(card: CardDefinition, v: GameView): number {
  const us = v.players[v.actor],
    them = v.players[v.actor === 0 ? 1 : 0];
  switch (card.id) {
    case "PRC-001":
    case "PRC-013":
      return us.networkCount <= 2 && card.id === "PRC-001" ? -1 : 60;
    case "PRC-003":
      return them.heat < 2 ? 73 : 40;
    case "PRC-005":
    case "PRC-112":
      return us.shards < 5 ? 82 : 50;
    case "PRC-008":
      return us.shards <= 3 && us.networkCount > 3 && us.heat < 1 ? 70 : -1;
    case "PRC-016":
      return us.seeker.exhausted && us.networkCount > 2 ? 21 : -1;
    case "PRC-019":
      return us.council.some((c) => c.definition && c.definition.type !== "moment") &&
        us.grid.filter(Boolean).length < 6
        ? 55
        : -1;
    case "PRC-026":
    case "PRC-029":
      return -2; // Voluntary archive or redirect rarely pays for a routine delve.
    case "PRC-047":
    case "PRC-055":
    case "PRC-090":
    case "PRC-135":
      return 70;
    case "PRC-122": {
      // The stage reaction identifies our own facedown card by its public slot.
      const slot = v.windowContext?.target?.slot;
      const staged = slot === undefined ? null : us.grid[slot]?.definition;
      return staged?.id === "PRC-034" || staged?.id === "PRC-033" ? 65 : -1;
    }
    case "PRC-143":
      if (them.networkCount === 1 && us.networkCount > 0) return 180;
      return us.heat && us.networkCount > 2 ? 57 : 20;
    case "PRC-144":
      return -2;
    case "PRC-154":
      return them.heat < 3 && us.shards >= 2 ? 65 : -1;
    default:
      return 5;
  }
}

function effectValue(v: GameView, m: Move, source?: CardView): number {
  const us = v.players[v.actor],
    them = v.players[v.actor === 0 ? 1 : 0];
  switch (v.effect) {
    case "councilPayment":
    case "splitCouncil":
    case "exhaustTotal":
      // Marking is reversible. Even a fixed tie break must finish the choice.
      if (m.id === "effect:pay" || m.id === "effect:divide") return 2;
      if (m.selected) return -1;
      return m.id === "effect:decline" ? 0 : 1;
    case "stage":
      if (m.cardId && source?.definition)
        return Math.max(...us.grid.map((_, slot) => stageValue(source.definition!, slot, us)));
      if (m.slot !== undefined) return us.grid[m.slot] ? -25 : 4;
      return 0;
    case "gate":
      if (m.slot !== undefined) return us.grid[m.slot]?.definition?.type === "source" ? 9 : 5;
      return 1;
    case "cipher":
      if (m.slot !== undefined)
        return (
          (us.grid[m.slot]?.definition?.type === "agent" ? 1 : 3) +
          Number(!!us.grid[m.slot]?.exhausted)
        );
      return 0;
    case "discoverStaged":
      return m.id === "effect:discover" ? 5 : 0;
    case "cool":
      return m.targetSeat ===
        (them.networkCount === 1 || us.networkCount <= 1 ? 1 - v.actor : v.actor)
        ? 5
        : 0;
    case "catwalk":
      return m.id === "effect:archive" ? 4 : 0;
    case "bounceRival":
      return m.slot === undefined
        ? 0
        : (them.grid[m.slot]?.definition?.cost ?? 0) + Number(!!them.grid[m.slot]?.forged);
    case "archiveToShift":
    case "archiveToRedirect":
      return source?.definition
        ? -handValue(source.definition) - (source.definition.type === "agent" ? 15 : 0)
        : 0;
    case "redirect":
      return m.district ? delveValue(m.district, v) + (m.slot === undefined ? 2 : 0) : 0;
    default:
      return 0;
  }
}

/** Rank only the actions offered to the acting player. Hidden cards have no definition. */
function moveValue(v: GameView, m: Move, source?: CardView): number {
  const us = v.players[v.actor],
    them = v.players[v.actor === 0 ? 1 : 0];
  const def = source?.definition;
  switch (m.kind) {
    case "mulliganConfirm":
      return 0;
    case "mulliganToggle":
      return !m.selected && def && (def.type === "agent" || handValue(def) <= 1) ? 5 : -1;
    case "pass":
    case "passReaction":
      return 0;
    case "gain":
      return us.shards <= 1 ? 84 : us.shards <= 3 ? 60 : 40;
    case "draw":
      if (us.knownNetwork?.[0]?.type === "agent" && us.networkCount > 1) return 85;
      return us.networkCount > 4 && us.council.length < 3 ? 47 : 12;
    case "stage":
      return def && m.slot !== undefined ? stageValue(def, m.slot, us) : 0;
    case "shift":
      return 5;
    case "delve":
      return m.district ? delveValue(m.district, v) : 0;
    case "collect": {
      if (!def) return -1;
      const shards =
        (def.collectShards ?? 0) +
        Number(def.id === "PRC-089" && us.grid.findIndex((c) => c?.id === source?.id) % 3 === 1);
      if (source && us.shards >= 2 && collectSpendsCipher(v, source)) return -1;
      if (def.collectCards && us.networkCount > 1 && us.knownNetwork?.[0]?.type === "agent")
        return 85;
      if (shards) return us.shards < 10 || v.delve ? 58 : 2;
      if (us.networkCount <= 3 || us.council.length >= 5) return -1;
      return 26;
    }
    case "rush":
      return -2;
    case "forge": {
      if (!def) return -1;
      // Silent Interrogator archives four opposing cards only when discovered.
      if (def.id === "PRC-034") return -2;
      const cost = def.cost ?? 0;
      const approached =
        v.delve &&
        v.delve.attacker !== v.actor &&
        v.delve.row * 3 + districts.indexOf(v.delve.district) ===
          us.grid.findIndex((c) => c?.id === source?.id);
      if (approached && def.barrier && (them.shards < def.barrier || def.type === "agent"))
        return 66;
      if (def.collectShards && (us.shards >= cost + 2 || cost <= 1)) return 38;
      if (def.type === "obstacle" && (approached || cost === 0)) return 25;
      if (def.id === "PRC-112" && us.council.length <= 3) return 23;
      return -2;
    }
    case "ability":
      return def ? abilityValue(def, v) : -1;
    case "effect":
      return effectValue(v, m, source);
    case "discover":
    case "confront":
      return 15;
    case "avoid": {
      if (!v.delve) return 0;
      const card = them.grid[v.delve.row * 3 + districts.indexOf(v.delve.district)];
      if (!card?.definition) return 0;
      return card.definition.type === "agent" &&
        canSecure(card.definition, us) &&
        us.shards >=
          (card.scrapCost ?? card.definition.scrap ?? 0) +
            (card.barrierCost ?? card.definition.barrier ?? 0)
        ? 0
        : 20;
    }
    case "continue":
      return 12;
    case "retreat":
      return 0;
    case "heat":
      if (!v.delve) return -1;
      if (v.delve.district === "network") {
        const afterHeat = us.shards - them.heat - 1;
        const known = them.knownNetwork ?? [];
        const reachable = known.slice(0, them.heat);
        if (
          reachable.some(
            (card) => affordableAgent(card, us, us.shards) && !affordableAgent(card, us, afterHeat),
          )
        )
          return -1;
        const extra = known[them.heat];
        if (extra && affordableAgent(extra, us, afterHeat)) return 10;
      }
      return buyHeat(v.delve.district, them, us.shards) ? 10 : -1;
    case "skipHeat":
      return 0;
    case "trigger":
      return 5;
    case "skipTrigger":
      return 0;
    case "payBarrier":
      return 12;
    case "take":
      if (v.engaged?.definition?.type === "agent") return 100;
      if (v.delve?.district === "archives" && v.delve.row === 3) return 15;
      // Keep enough shards to secure the next agent in this breach.
      return us.shards - (v.engaged?.scrapCost ?? v.engaged?.definition?.scrap ?? 0) >= 4 ? 5 : -2;
    case "leave":
      return 0;
    case "archive":
      return def ? 10 - handValue(def) - (def.type === "agent" ? 12 : 0) : 0;
    default:
      return 0;
  }
}

export const botStrategies = ["balanced", "raider", "warden"] as const;
export type BotStrategy = (typeof botStrategies)[number];

export function isBotStrategy(value: unknown): value is BotStrategy {
  return botStrategies.some((strategy) => strategy === value);
}

// Guard a district containing an agent, or a staged agent farther down its path.
// Only the publicly remembered top of the Network is available to the policy.
function wardenGuardValue(us: PlayerView, slot: number): number {
  const column = slot % 3;
  const district = districts[column];
  const exposed =
    district === "network"
      ? us.knownNetwork?.[0]?.type === "agent"
      : us[district].some((card) => card.definition?.type === "agent");
  const firstAgent = us.grid.findIndex(
    (card, index) => index % 3 === column && card?.definition?.type === "agent",
  );
  const target = firstAgent >= 0 ? firstAgent : us.grid.length;
  if (slot >= target || (!exposed && firstAgent < 0)) return 0;
  const guarded = us.grid.some(
    (card, index) =>
      index < target &&
      index % 3 === column &&
      card?.definition?.type === "obstacle" &&
      !card.exhausted,
  );
  return guarded ? 0 : 55;
}

function wardenValue(view: GameView, move: Move, source?: CardView): number {
  const score = moveValue(view, move, source);
  const us = view.players[view.actor];
  if (source?.definition?.type !== "obstacle") return score;
  if (move.kind === "stage" && move.slot !== undefined && !us.grid[move.slot])
    return score + wardenGuardValue(us, move.slot);
  if (
    move.kind === "forge" &&
    view.delve &&
    view.delve.attacker !== view.actor &&
    us.grid[view.delve.row * 3 + districts.indexOf(view.delve.district)]?.id === source.id &&
    (source.definition.barrier ?? 0) > 0
  )
    return 85;
  return score;
}

function raiderValue(view: GameView, move: Move, source?: CardView): number {
  const us = view.players[view.actor];
  if (move.kind === "mulliganToggle") {
    // Keep an opening with a shard engine. Otherwise dig for one while
    // retaining Silent Interrogator, which can guard the Network immediately.
    const income = us.council.some(
      (card) =>
        card.definition?.type === "source" &&
        (card.definition.collectShards || card.definition.id === "PRC-112"),
    );
    return !income && !move.selected && source?.definition?.id !== "PRC-034" ? 5 : -1;
  }
  const score = moveValue(view, move, source);
  if (move.kind !== "delve" || score <= 30) return score;
  // A poor Raider can still secure agents from Archives for free.
  if (us.shards < 3 && move.district !== "archives") return score;
  // Keep a fresh raid ahead of staging a guard for the opening cipher.
  return score + 38;
}

export function chooseBotMove(
  view: GameView,
  strategy: BotStrategy = "balanced",
  random: () => number = Math.random,
): Move | null {
  if (!view.moves.length) return null;

  const rank = { warden: wardenValue, raider: raiderValue, balanced: moveValue }[strategy];
  const us = view.players[view.actor];
  const cards = new Map(
    [us.seeker, ...us.council, ...us.grid].filter((c): c is CardView => !!c).map((c) => [c.id, c]),
  );
  const plans = capturePlans(view);
  let best = view.moves[0];
  let highest = -Infinity;
  const ties: Move[] = [];
  for (const move of view.moves) {
    const source = move.cardId ? cards.get(move.cardId) : undefined;
    const score = planValue(view, move, source, plans, rank(view, move, source));
    if (score > highest) {
      highest = score;
      best = move;
      ties.length = 0;
    }
    // Balanced varies equally ranked routes without changing action priority.
    const tiedRoute = strategy === "balanced" && best.kind === "delve" && move.kind === "delve";
    if (score === highest && (strategy === "raider" || tiedRoute)) ties.push(move);
  }
  return ties.length ? ties[Math.floor(random() * ties.length)] : best;
}
