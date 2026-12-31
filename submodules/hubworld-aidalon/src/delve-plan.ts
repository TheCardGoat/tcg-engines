import { shardCollectionValue } from "./effects";
import {
  districts,
  type CardDefinition,
  type CardView,
  type District,
  type GameView,
  type Move,
  type PlayerView,
} from "./types";

export function canSecure(card: CardDefinition, us: PlayerView): boolean {
  if (card.id === "PRC-013") return us.grid.some((c, i) => c && !c.exhausted && i % 3 === 0);
  if (card.id === "PRC-016") return !us.seeker.exhausted;
  if (card.id === "PRC-019") return us.grid.slice(0, 3).some((c) => c && !c.exhausted);
  return true;
}

interface Target {
  district: District;
  card: CardDefinition;
  cost: number;
  chance: number;
  extraHeat?: number;
  // How much the plan relies on the target staying in place for one rival action.
  survivesReply: number;
}

export function capturePlans(v: GameView): Target[] {
  if (v.phase !== "action" && v.phase !== "instant" && v.phase !== "heat") return [];
  const them = v.players[1 - v.actor];
  const attacking = v.delve?.attacker === v.actor;
  const targets: Target[] = [];
  for (const [column, district] of districts.entries()) {
    if (v.delve && (!attacking || district !== v.delve.district)) continue;
    let barriers = 0;
    for (let row = v.delve?.row ?? 0; row < 3; row++) {
      const c = them.grid[row * 3 + column];
      if (!c?.forged || !c.definition) continue;
      const barrier = c.barrierCost ?? c.definition.barrier ?? 0;
      if (c.definition.type === "agent")
        targets.push({
          district,
          card: c.definition,
          cost: barriers + barrier + (c.scrapCost ?? c.definition.scrap ?? 0),
          chance: 1,
          survivesReply: 0.85,
        });
      if (!c.exhausted) barriers += barrier;
    }
    const known = district === "network" ? them.knownNetwork : them.knownDistricts?.[district];
    if (!known?.some((card) => card.type === "agent")) continue;
    const count = district === "network" ? them.networkCount : them[district].length;
    for (const [i, card] of known.entries()) {
      if (card.type !== "agent") continue;
      for (const extra of [0, 1]) {
        const reach = Math.min(count, them.heat + extra);
        if (!reach || (district === "network" && i >= reach)) continue;
        targets.push({
          district,
          card,
          cost:
            barriers +
            (extra ? them.heat + 1 : 0) +
            (district === "archives" ? 0 : (card.scrap ?? 0)),
          chance: district === "network" ? 1 : reach / count,
          extraHeat: extra,
          // A rival can draw the Network top or stage a card from Council.
          survivesReply:
            district === "network" && i === 0 ? 0.48 : district === "council" ? 0.65 : 0.95,
        });
      }
    }
  }
  return targets;
}

function returnOnCapture(targets: Target[], us: PlayerView, rivalActs: boolean): number {
  let best = 0;
  for (const t of targets) {
    if (us.shards < t.cost || !canSecure(t.card, us)) continue;
    best = Math.max(best, t.chance * (rivalActs ? t.survivesReply : 1));
  }
  return best;
}

function afterSetup(us: PlayerView, m: Move, source?: CardView): PlayerView | undefined {
  if (m.kind === "gain") return { ...us, shards: us.shards + 1 };
  if (m.slot === undefined || !source) return;
  const grid = [...us.grid];
  if (m.kind === "shift" && m.from !== undefined) {
    [grid[m.from], grid[m.slot]] = [grid[m.slot], grid[m.from]];
    return { ...us, grid };
  }
  if (grid[m.slot] || (m.kind !== "stage" && m.kind !== "rush")) return;
  grid[m.slot] = { ...source, forged: m.kind === "rush", exhausted: false };
  return {
    ...us,
    grid,
    shards: us.shards - (m.kind === "rush" ? (source.definition?.rush ?? 0) : 0),
  };
}

// Before the rival's next basic action, check for a visible third agent on
// our grid. Facedown cards may pay ciphers but cannot be identified as targets.
function offersWinningReply(us: PlayerView, them: PlayerView): boolean {
  if (them.score.length < 2 || them.actions <= 0 || them.actions >= 3) return false;
  return districts.some((_, column) => {
    let shards = them.shards;
    for (let slot = column; slot < us.grid.length; slot += 3) {
      const card = us.grid[slot];
      if (!card?.forged || !card.definition) continue;
      const barrier = card.barrierCost ?? card.definition.barrier ?? 0;
      if (
        card.definition.type === "agent" &&
        canSecure(card.definition, them) &&
        shards >= barrier + (card.scrapCost ?? card.definition.scrap ?? 0)
      )
        return true;
      if (!card.exhausted) shards -= barrier;
    }
    return false;
  });
}

// On the mandatory opening action, a shift can ready coverage for agents we
// haven't seen. Count only outstanding ciphers, and avoid uncovering the Network.
function openingShift(v: GameView, move: Move, source?: CardView): number {
  const us = v.players[v.actor];
  if (
    us.actions !== 3 ||
    move.from === undefined ||
    move.slot === undefined ||
    !source?.definition ||
    source.exhausted ||
    us.grid[move.slot] ||
    source.definition.type === "agent" ||
    (move.from % 3 === 2 && source.definition.type === "obstacle")
  )
    return 0;
  const future = afterSetup(us, move, source)!;
  let gained = 0;
  for (const [agent, eligible] of [
    ["PRC-013", (i: number) => i % 3 === 0],
    ["PRC-019", (i: number) => i < 3],
  ] as const) {
    if (us.score.some((c) => c.definition?.id === agent)) continue;
    const covered = (p: PlayerView) => p.grid.some((c, i) => c && !c.exhausted && eligible(i));
    gained += Number(covered(future)) - Number(covered(us));
  }
  return gained > 0 ? 59 + 8 * gained : 0;
}

// Rush is an instant. At the approached slot a new barrier can end the
// rival's delve before it reaches a known agent. Allow for ready collectors.
function blocksWinningBreach(v: GameView, m: Move, source?: CardView): boolean {
  const d = v.delve;
  if (!d || d.attacker === v.actor || d.row >= 3 || !source?.definition?.barrier) return false;
  const us = v.players[v.actor],
    rival = v.players[d.attacker];
  const column = districts.indexOf(d.district);
  if (m.slot !== d.row * 3 + column || us.grid[m.slot] || rival.score.length < 2) return false;
  const available = rival.grid.reduce(
    (sum, c, slot) => {
      if (!c?.forged || c.exhausted) return sum;
      return sum + shardCollectionValue(c.definition, slot);
    },
    rival.shards + (rival.seeker.exhausted ? 0 : (rival.seeker.definition?.collectShards ?? 0)),
  );
  const reduction =
    m.slot < 3 ? rival.grid.filter((c) => c?.forged && c.definition?.id === "PRC-078").length : 0;
  if (available >= source.definition.barrier - reduction) return false;
  const faces =
    d.district === "network"
      ? (us.knownNetwork ?? [])
      : us[d.district].flatMap((c) => (c.definition ? [c.definition] : []));
  return faces.some((c, index) => {
    const discoveries = d.district === "network" ? index + 1 : 1;
    if (discoveries > us.heat + 1) return false;
    const heatCost = discoveries > us.heat ? us.heat + 1 : 0;
    return (
      c.type === "agent" &&
      canSecure(c, rival) &&
      available >= heatCost + (d.district === "archives" ? 0 : (c.scrap ?? 0))
    );
  });
}

export function planValue(
  v: GameView,
  m: Move,
  source: CardView | undefined,
  targets: Target[],
  base: number,
): number {
  if (m.kind === "rush" && blocksWinningBreach(v, m, source)) return 95;
  if (m.kind === "shift") base = Math.max(base, openingShift(v, m, source));
  if (!targets.length) return base;
  const us = v.players[v.actor],
    them = v.players[1 - v.actor];
  const prize = us.score.length >= 2 ? 185 : 115;
  if (m.kind === "heat" && them.heat > 0) {
    const free = returnOnCapture(
      targets.filter((t) => t.extraHeat === 0),
      us,
      false,
    );
    const paid = returnOnCapture(
      targets.filter((t) => t.extraHeat === 1),
      us,
      false,
    );
    if (free > paid) return -1;
    if (paid > free) return 10;
  }
  if (m.kind === "collect" && source && v.delve?.attacker === v.actor) {
    const grid = us.grid.map((c) => (c?.id === source.id ? { ...c, exhausted: true } : c));
    const seeker = source.id === us.seeker.id ? { ...us.seeker, exhausted: true } : us.seeker;
    const shards =
      us.shards +
      shardCollectionValue(
        source.definition,
        us.grid.findIndex((c) => c?.id === source.id),
      );
    const after = returnOnCapture(targets, { ...us, grid, seeker, shards }, false);
    if (after < returnOnCapture(targets, us, false)) return -1;
  }
  if (m.kind === "delve") {
    const path = targets.filter((t) => t.district === m.district);
    const chance = returnOnCapture(path, us, false);
    if (chance) return Math.max(base, chance * prize + 28);
    // Rush can supply a missing positional cipher during our approach window.
    const runner = us.council.find((c) => c.definition?.rush !== undefined);
    const cost = runner?.definition?.rush;
    if (runner && cost !== undefined && us.score.length >= 2 && us.shards >= cost) {
      for (const [slot, card] of us.grid.entries()) {
        if (card) continue;
        const future = afterSetup(us, { ...m, kind: "rush", slot }, runner)!;
        const withRush = returnOnCapture(path, future, false);
        if (withRush) return Math.max(base, withRush * prize);
      }
    }
    return base;
  }
  if (m.kind !== "shift" && m.kind !== "stage" && m.kind !== "gain" && m.kind !== "rush")
    return base;
  const rushing = m.kind === "rush";
  if (rushing ? v.delve?.attacker !== v.actor : us.actions < 2) return base;
  const future = afterSetup(us, m, source);
  if (!future || (!rushing && offersWinningReply(future, them))) return base;
  const chance = returnOnCapture(targets, future, !rushing && them.actions > 0);
  // An immediate capture takes priority over giving the rival a reply.
  if (!chance || chance <= returnOnCapture(targets, us, false)) return base;
  // Avoid exposing a new agent when the rival needs only one to win.
  if (source?.definition?.type === "agent" && them.score.length === 2 && !rushing) return base;
  return Math.max(base, 42 + prize * chance + Math.min(base, 80) * 0.08 - (rushing ? 15 : 0));
}
