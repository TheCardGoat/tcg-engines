// Frozen v2 comparator from PR #4516.
import { candidateActions } from "../../src/actions.ts";
import { applyAction } from "../../src/reducer.ts";
import {
  base,
  board,
  damageImmune,
  definition,
  keyword,
  might,
  other,
  units,
  victoryScore,
  trashPlayOptions,
} from "../../src/queries.ts";
import type { Action, CardInstance, GameState, PlayerId } from "../../src/types.ts";
import { domains, type Domain } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

export const RIFTBOUND_EXPERT = {
  id: "expert-oracle-v2",
  label: "Expert (full information)",
  informationPolicy: "oracle",
} as const;

export interface ExpertOptions {
  maxNodes?: number;
  depth?: number;
  beamWidth?: number;
  candidatesPerNode?: number;
}
export interface ExpertDecision {
  action: Action;
  score: number;
  nodes: number;
  opponentNodes: number;
  depth: number;
  exhausted: boolean;
  informationPolicy: "oracle";
}
const actor = (state: GameState): PlayerId => state.prompt?.player ?? state.priority;

function cardValue(state: GameState, card: CardInstance): number {
  const def = definition(card);
  if (def.kind === "unit") {
    // A this-turn pump on an exhausted unit at base cannot fund a normal
    // attack. Do not count that temporary Might as lasting material.
    const idlePump =
      card.zone === "board" && !card.ready && card.location === base(card.controller)
        ? card.modifiers.reduce((sum, modifier) => sum + Math.max(0, modifier.amount), 0)
        : 0;
    return (
      3 + Math.max(0, might(state, card) - idlePump) * 1.25 + Math.min(3, def.cost.energy * 0.3)
    );
  }
  return def.kind === "gear" ? 2.5 + def.cost.energy * 0.5 : 2 + def.cost.energy * 0.2;
}

/** Full-information positional estimate. Only the reducer can award points or a win. */
export function evaluateRiftbound(state: GameState, player: PlayerId): number {
  if (state.winner) return state.winner === player ? 100000 : -100000;
  const target = victoryScore(state);
  const side = (id: PlayerId): number => {
    const p = state.players[id];
    const permanents = board(state, id);
    const army = units(state, id);
    const runes = permanents.filter((card) => definition(card).kind === "rune");
    const capacity = runes.filter((card) => card.ready).length + p.energy;
    let value = p.points * 55 + (p.points >= target - 1 ? 35 : 0);
    // Recycled runes have a real future cost. Floating Energy must not be worth
    // more than a ready rune, or the bot taps resources without a purpose.
    value += runes.length * 2.5 + capacity * 0.65;
    value += Object.values(p.power).reduce((sum, n) => sum + n, 0) * 1.4;
    for (const card of permanents) {
      const kind = definition(card).kind;
      if (kind === "rune" || kind === "legend") continue;
      value += cardValue(state, card);
      if (kind === "unit") {
        value += card.ready && !card.stunned ? 1.8 : 0;
        value -= Math.min(card.damage, might(state, card)) * 0.45;
        value += keyword(state, card, "ganking") * 0.7;
      }
    }
    for (const cardId of p.hand) {
      const card = state.cards[cardId];
      const def = definition(card);
      value += 2 + Math.min(3, cardValue(state, card) * 0.18);
      // Prefer an opening curve and retain playable interaction. No card-name rules.
      if (def.kind === "unit") value += Math.max(0, 6 - def.cost.energy) * 0.45;
      if (def.cost.energy <= capacity) value += 0.7;
    }
    for (const card of Object.values(state.cards)) {
      if (card.controller !== id) continue;
      if (card.zone === "hidden") value += 3;
      // A pending permanent is not lost material while the opponent has priority.
      if (card.zone === "chain") value += cardValue(state, card) * 0.8;
    }
    for (const field of state.battlefields) {
      const friendly = army.filter((card) => card.location === field.id);
      const enemy = units(state, other(id), field.id);
      if (field.controller === id && !field.contested) {
        const defense = friendly.reduce((n, card) => n + might(state, card), 0);
        value += 18 + Math.min(8, defense);
        if (p.points >= target - 1) value += 45;
      } else if (friendly.length && !enemy.length) {
        // An unopposed showdown still needs passes before it scores.
        value += 16;
      }
    }
    return value;
  };
  return side(player) - side(other(player));
}

/** Exclude the append-only event journal from cycle keys, but retain all rule history. */
function positionKey(state: GameState): string {
  const { events: _events, ...position } = state;
  return JSON.stringify(position);
}

/** Do not recycle a permanent resource just to push consequences beyond the
 * search horizon. Keep conservative allowances for dynamic costs and prompts. */
function hasPowerUse(state: GameState, player: PlayerId, rune: CardInstance): boolean {
  const runeDomains = definition(rune).domains;
  const pool = state.players[player].power;
  const energy =
    state.players[player].energy +
    board(state, player).filter((card) => definition(card).kind === "rune" && card.ready).length;
  const knownDomains: ReadonlySet<string> = new Set(domains);
  const needsPower = (value: unknown): boolean => {
    if (!value || typeof value !== "object") return false;
    if ("type" in value && value.type === "payPower") return true;
    if (
      "energy" in value &&
      typeof value.energy === "number" &&
      "power" in value &&
      typeof value.power === "number" &&
      value.power > 0 &&
      "domains" in value &&
      Array.isArray(value.domains)
    ) {
      const accepted = value.domains.filter(
        (domain): domain is Domain => typeof domain === "string" && knownDomains.has(domain),
      );
      const compatible =
        !accepted.length ||
        !runeDomains.length ||
        runeDomains.some((domain) => accepted.includes(domain));
      const available = accepted.length
        ? (pool.universal ?? 0) + accepted.reduce((sum, domain) => sum + (pool[domain] ?? 0), 0)
        : Object.values(pool).reduce((sum, amount) => sum + amount, 0);
      if (compatible && value.energy <= energy && value.power > available) return true;
    }
    return Object.values(value).some(needsPower);
  };
  if (state.prompt) {
    if (state.prompt.type === "finalizePlay") return true;
    // Only actual payment demand may justify recycling during a prompt.
    // Free target/ordering choices must not become resource-spending detours.
    if (
      state.prompt.type === "targets" &&
      state.prompt.candidates.flat().some((id) => {
        const target = state.cards[id];
        return target?.controller === other(player) && keyword(state, target, "deflect") > 0;
      })
    )
      return true;
    return needsPower(state.prompt);
  }
  if (energy > 0 && units(state, other(player)).some((card) => keyword(state, card, "deflect") > 0))
    return true;
  for (const card of Object.values(state.cards)) {
    if (card.controller !== player || ["deck", "runeDeck", "removed", "chain"].includes(card.zone))
      continue;
    if (card.zone === "trash") {
      if (trashPlayOptions(state, player, card).some((option) => needsPower(option.cost)))
        return true;
      continue;
    }
    // Hidden payments and variable costs can use any Power domain.
    if (
      card.zone === "hand" &&
      keyword(state, card, "hidden") &&
      Object.values(pool).reduce((sum, amount) => sum + amount, 0) < 1 &&
      state.battlefields.some((field) => field.controller === player)
    )
      return true;
    if (needsPower(definition(card))) return true;
  }
  return state.battlefields.some((field) => needsPower(getGameplayCard(field.cardId)));
}

/** Reserve resources, movement groups and passing before large target products.
 * Every proposal (including supplemental groups) is checked by the real reducer. */
function* proposals(state: GameState, player: PlayerId): Generator<Action> {
  const powerUses = new Map<string, boolean>();
  const powerAllowed = (id: string): boolean => {
    const card = state.cards[id];
    let allowed = powerUses.get(card.cardId);
    if (allowed === undefined) {
      allowed = hasPowerUse(state, player, card);
      powerUses.set(card.cardId, allowed);
    }
    return allowed;
  };
  if (state.prompt?.type === "targets")
    yield { type: "chooseTargets", targets: [], payCost: false };
  if (state.prompt?.type === "finalizePlay") yield { type: "cancelPlay" };
  if (state.prompt?.type === "damage") {
    const targets = state.prompt.targets.filter((id) => !damageImmune(state, state.cards[id]));
    // Try each casualty first; the reducer enforces Tank/Backline ordering.
    for (const first of targets)
      yield { type: "assignDamage", order: [first, ...targets.filter((id) => id !== first)] };
  }
  if (!state.prompt && state.phase !== "mulligan") {
    yield state.chain.length || state.showdown ? { type: "pass" } : { type: "endTurn" };
    const seenRunes = new Set<string>();
    for (const card of board(state, player)) {
      if (definition(card).kind !== "rune") continue;
      const key = `${card.cardId}:${card.ready}`;
      if (seenRunes.has(key)) continue;
      seenRunes.add(key);
      if (card.ready) yield { type: "rune", card: card.id, mode: "energy" };
      if (powerAllowed(card.id)) yield { type: "rune", card: card.id, mode: "power" };
    }
    if (!state.chain.length && !state.showdown) {
      const ready = units(state, player).filter((card) => card.ready);
      for (const field of state.battlefields) {
        const eligible = ready.filter((card) => card.location !== field.id);
        for (const card of eligible.slice(0, 3)) {
          yield { type: "move", cards: [card.id], destination: field.id };
        }
        if (eligible.length > 1)
          yield { type: "move", cards: eligible.map((card) => card.id), destination: field.id };
        // Partial armies avoid committing every unit to one battlefield.
        for (let i = 0; i < Math.min(eligible.length, 3); i++)
          for (let j = i + 1; j < Math.min(eligible.length, 3); j++) {
            yield { type: "move", cards: [eligible[i].id, eligible[j].id], destination: field.id };
          }
      }
      for (const card of ready.slice(0, 3))
        if (card.location !== base(player))
          yield { type: "move", cards: [card.id], destination: base(player) };
    }
  }
  for (const action of candidateActions(state, player)) {
    if (action.type === "rune" && action.mode === "power" && !powerAllowed(action.card)) continue;
    yield action;
  }
}
interface Node {
  state: GameState;
  first: Action;
  score: number;
  seen: ReadonlySet<string>;
  ply: number;
}

function integer(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error(`Search limit must be an integer from 1 to ${max}`);
  return value;
}

/** Deterministic beam planning with adversarial greedy replies and a separate
 * continuation budget. Takes authoritative state: never use a redacted view here.
 * The node budget counts failed commands too, not just legal search edges. */
export function decideRiftboundExpert(
  state: GameState,
  options: ExpertOptions = {},
): ExpertDecision {
  if (state.winner) throw new Error("Cannot choose an action in a finished game");
  const maxNodes = integer(options.maxNodes, 2048, 100000);
  const depth = integer(options.depth, 10, 40);
  const width = integer(options.beamWidth, 4, 16);
  const candidateLimit = integer(options.candidatesPerNode, 48, 512);
  const player = actor(state);
  let nodes = 0;
  let opponentNodes = 0;
  let reachedDepth = 0;
  const expand = (node: Node, budget: number): Node[] => {
    const turn = actor(node.state);
    const result: Node[] = [];
    const actions = new Set<string>();
    const positions = new Set<string>();
    let attempted = 0;
    for (const action of proposals(node.state, turn)) {
      const key = JSON.stringify(action);
      if (actions.has(key)) continue;
      actions.add(key);
      if (nodes >= budget || attempted++ >= candidateLimit) break;
      nodes++;
      if (turn !== player) opponentNodes++;
      const next = applyAction(node.state, turn, action);
      if (!next.ok) continue;
      const position = positionKey(next.state);
      if (node.seen.has(position) || positions.has(position)) continue;
      positions.add(position);
      const ply = node.ply + 1;
      // Prefer winning this turn to passing for a later hold. Command count
      // alone is misleading: a conquest can require several priority passes.
      const delay = (next.state.turn - state.turn) * 100 + ply * 0.1;
      const terminalAdjustment = next.state.winner
        ? next.state.winner === player
          ? -delay
          : delay
        : 0;
      // Price an unresolved fight after passes and damage, rather than treating
      // an exhausted attacker as if it will survive. This is a no-response
      // ordering estimate; normal search still explores spells and reactions.
      // All projection commands use the reducer and count against the same budget.
      let projected = next.state;
      for (let step = 0; step < 8 && nodes < budget && !projected.winner; step++) {
        if (!projected.chain.length && !projected.showdown) break;
        if (projected.prompt && projected.prompt.type !== "damage") break;
        const responder = actor(projected);
        const settling =
          projected.prompt?.type === "damage"
            ? candidateActions(projected, responder)
            : [{ type: "pass" } as const];
        let settled: GameState | undefined;
        for (const action of settling) {
          if (action.type !== "pass" && action.type !== "assignDamage") break;
          if (nodes >= budget) break;
          nodes++;
          if (responder !== player) opponentNodes++;
          const resolution = applyAction(projected, responder, action);
          if (resolution.ok) {
            settled = resolution.state;
            break;
          }
        }
        if (!settled) break;
        projected = settled;
      }
      result.push({
        state: next.state,
        first: reachedDepth === 0 ? action : node.first,
        score: evaluateRiftbound(projected, player) + terminalAdjustment,
        seen: new Set([...node.seen, position]),
        ply,
      });
    }
    result.sort((a, b) => (turn === player ? b.score - a.score : a.score - b.score));
    return turn === player ? result.slice(0, width) : result.slice(0, 1);
  };
  const initial: Node = {
    state,
    first: { type: "pass" },
    score: evaluateRiftbound(state, player),
    ply: 0,
    seen: new Set([positionKey(state)]),
  };
  // Root must get a full candidate slice even with a small requested budget.
  let beam = expand(initial, maxNodes);
  if (!beam.length) throw new Error("No legal action found within the expert search budget");
  reachedDepth = 1;
  const planningBudget = Math.max(nodes, Math.floor(maxNodes * 0.7));
  for (; reachedDepth < depth && nodes < planningBudget; reachedDepth++) {
    const next: Node[] = [];
    for (const node of beam) {
      if (node.state.winner || node.state.turn > state.turn + 1) next.push(node);
      else {
        const children = expand(node, planningBudget);
        next.push(...(children.length ? children : [node]));
      }
    }
    next.sort((a, b) => b.score - a.score);
    beam = next.slice(0, width);
    if (beam.every((node) => node.state.winner)) break;
  }
  // Equal per-finalist reply budgets avoid giving only the first line scrutiny.
  const allowance = Math.floor((maxNodes - nodes) / beam.length);
  const checked = beam.map((node) => {
    const limit = nodes + allowance;
    let current = node;
    for (let step = 0; step < 6 && nodes < limit && !current.state.winner; step++) {
      if (current.state.turn > state.turn + 1) break;
      const next = expand(current, limit)[0];
      if (!next) break;
      current = next;
    }
    return current;
  });
  checked.sort((a, b) => b.score - a.score);
  return {
    action: checked[0].first,
    score: checked[0].score,
    nodes,
    opponentNodes,
    depth: reachedDepth,
    exhausted: nodes >= maxNodes,
    informationPolicy: "oracle",
  };
}
