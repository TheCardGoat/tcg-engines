import { lilliaOpening } from "./bot-lillia-mulligan.ts";
import { lilliaSpriteFlow } from "./bot-sprite-flow.ts";
import { rivenGoldDraw } from "./bot-riven-draw.ts";
import { vexReviewMulligan } from "./bot-vex-mulligan.ts";
import { rivenChampionPlan } from "./bot-riven-champion.ts";
import { rivenBlitzcrankTarget } from "./bot-riven-blitzcrank.ts";
import { rivenMulligan, rivenReviewMulligan } from "./bot-riven-mulligan.ts";
import {
  charmExposesHolder,
  hasVexLegend,
  vexDevelopmentPlan,
  vexReserveValue,
} from "./bot-vex-plan.ts";
import { evelynnHiddenPlan } from "./bot-hidden-plan.ts";
import { lilliaSpritePlan } from "./bot-sprite-plan.ts";
import {
  ornnEquipmentProposal,
  ireliaEquipmentPlan,
  rivenBladePlan,
  reviewHoldEquipmentPlan,
} from "./bot-equipment-plan.ts";
import { lilliaCombatPlan, reserveLilliaAttacker } from "./bot-lillia-plan.ts";
import {
  findDeckhandDevelopment,
  findScoringAttack,
  findWinningOpenConquest,
} from "./bot-scoring-plan.ts";
import {
  findReviewRescuePlay,
  isReviewRuneRecycle,
  preparePayment,
  reviewDeployments,
  reviewExposedAttack,
  reviewTurnBoundary,
} from "./bot-review-tactics.ts";
import {
  canUseMoreEnergy,
  canUseMorePower,
  isUnansweredPureLoss,
  reviewDefensiveCoverage,
  reviewAttackReach,
} from "./bot-review-guards.ts";
import { findReviewSequence } from "./bot-review-sequences.ts";
import { findReviewHoldDefense } from "./bot-review-hold-defense.ts";
import { hasReviewAmbushThreat, reviewAmbushReply } from "./bot-review-ambush.ts";
import { hasAddEffect, immediateEffects } from "./effect-walk.ts";
import { candidateActions, playActions } from "./actions.ts";
import { activatedAbilities } from "./abilities.ts";
import { applyAction, inspectActionPayment, previewPlayPrice } from "./reducer.ts";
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
  withQueryIndex,
  trashPlayOptions,
  standardMoveConnected,
  conditionMet,
  playLocations,
} from "./queries.ts";
import type { Action, CardInstance, GameState, PlayerId } from "./types.ts";
import { domains, type Domain } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

export const RIFTBOUND_EXPERT = {
  id: "expert-oracle-v11",
  label: "Expert (full information)",
  informationPolicy: "oracle",
} as const;

export interface ExpertOptions {
  /** Present a validated rune-payment prefix with its play or activation. */
  groupPayments?: boolean;
  /** Conservative native probes for short, visible review searches. */
  reviewSafety?: boolean;
  /** Use the 40-node equipment policy for quiet Ornn and Irelia development. */
  equipmentDevelopment?: boolean;
  maxNodes?: number;
  depth?: number;
  beamWidth?: number;
  candidatesPerNode?: number;
}
type SearchLimits = Required<
  Pick<ExpertOptions, "maxNodes" | "depth" | "beamWidth" | "candidatesPerNode" | "reviewSafety">
>;

export interface ExpertDecision {
  action: Action;
  /** Limits used when equipment development replaces the caller's review search. */
  effectiveLimits?: SearchLimits;
  /** Native commands in order; action remains the first command for compatibility. */
  actions?: Action[];
  /** Native payment/entry prefix; each entry requires the same authoritative values. */
  paymentPlan?: { state: GameState; action: Action }[];
  continuation?: boolean;
  score: number;
  nodes: number;
  opponentNodes: number;
  depth: number;
  exhausted: boolean;
  informationPolicy: "oracle";
}
const actor = (state: GameState): PlayerId => state.prompt?.player ?? state.priority;
const floatingPowerValue = 1.4;

function cardValue(state: GameState, card: CardInstance): number {
  const def = definition(card);
  if (def.kind === "unit") {
    // A this-turn pump on an exhausted unit at base cannot fund a normal
    // attack. Do not count that temporary Might as lasting material.
    const idlePump =
      card.zone === "board" &&
      !card.ready &&
      (card.location === base(card.controller) ||
        !state.showdown ||
        state.showdown.location !== card.location ||
        units(state, other(card.controller), card.location).length === 0)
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
  return evaluateWithFieldPlans(state, player, false);
}

function evaluateWithFieldPlans(
  state: GameState,
  player: PlayerId,
  checkFieldPressure: boolean,
): number {
  if (state.winner) return state.winner === player ? 100000 : -100000;
  return withQueryIndex(state, () => evaluatePosition(state, player, checkFieldPressure));
}

function evaluatePosition(state: GameState, player: PlayerId, checkFieldPressure: boolean): number {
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
    value += Object.values(p.power).reduce((sum, n) => sum + n, 0) * floatingPowerValue;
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
    const legend = permanents.find((card) => card.zone === "legend" && !card.createdBy);
    switch (legend?.cardId) {
      case "rad-153-167": // A hidden play on Evelynn's turn replaces itself.
        // Value the first hidden card most because the draw triggers once per turn.
        value += Object.values(state.cards).some(
          (card) => card.controller === id && card.zone === "hidden",
        )
          ? state.turnPlayer === id
            ? 5
            : 2
          : 0;
        break;
      case "ven-155-166": // Kennen can convert Empower into Assault.
        value += legend.empowered && legend.ready && army.length ? 4 : 0;
        break;
      case "rad-149-167": // Each occupied field opens another ready deployment.
        value +=
          state.battlefields.filter((field) => field.controller === id).length *
          (p.hand.some((key) => definition(state.cards[key]).kind === "unit") ? 5 : 2);
        break;
      case "unl-193-219": // Vex stuns incoming units while at a battlefield.
        value += army.some((card) => card.cardId === "unl-150-219" && card.location !== base(id))
          ? 7
          : 0;
        break;
      case "ven-139-166": // Empower strengthens both the retreat and Akali's movement damage.
        value +=
          (legend.empowered && army.length ? 3 : 0) +
          (army.some((card) => card.cardId === "ven-021-166" && card.empowered) ? 5 : 0);
        break;
      case "sfd-189-221": {
        // Ornn converts equipment into pressure through carriers.
        const equipment = permanents.filter((card) => definition(card).kind === "gear");
        value += Math.min(army.length, equipment.length, 3) * 2;
        value += equipment.filter((card) => card.attachedTo).length * 2;
        break;
      }
      case "sfd-195-221": // Ready Irelia can move again after a targeted play.
        value += army.some((card) => card.cardId === "sfd-057-221") ? 3 : 0;
        value += legend.ready && army.some((card) => !card.ready) ? 2 : 0;
        break;
      case "ogs-019-024": // Yi gains Deflect and Ganking at six XP.
        value += Math.min(6, p.xp ?? 0);
        break;
      case "unl-189-219": // Moving Lillia leaves a Sprite at her former location.
        value += army.some((card) => card.cardId === "unl-082-219") ? 4 : 0;
        value += army.filter((card) => definition(card).token && card.ready).length * 2;
        break;
      case "ven-145-166": // Save capacity for Nasus's Empower and extra conquest point.
        value +=
          Math.min(8, runes.length) * 2 +
          (army.some((card) => card.cardId === "ven-046-166" && card.empowered) ? 9 : 0);
        break;
      case "ogn-247-298": // A ready Kai'Sa threatens a conquest draw.
        value += army.some((card) => card.cardId === "ogn-039-298") ? 4 : 0;
        value +=
          legend.ready && p.hand.some((key) => definition(state.cards[key]).kind === "spell")
            ? 2
            : 0;
        break;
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
        if (checkFieldPressure) {
          // A field with no surviving defender after the opposing attack is a weak source of points.
          const lasting = friendly.filter((card) => !keyword(state, card, "temporary"));
          const guard = lasting.reduce(
            (n, card) => n + might(state, card) + keyword(state, card, "shield"),
            0,
          );
          const attackers = units(state, other(id)).filter(
            (card) => card.location !== field.id && standardMoveConnected(state, card, field.id),
          );
          const incoming = attackers.reduce(
            (n, card) => n + might(state, card) + keyword(state, card, "assault"),
            0,
          );
          value -= Math.min(24, Math.max(0, incoming - guard + 1) * 3);
          if (!lasting.length) value -= 12;
        }
        value += 18 + Math.min(8, defense);
        if (p.points >= target - 1) value += 45;
      } else if (friendly.length && !enemy.length) {
        // An unopposed showdown still needs passes before it scores.
        value += 16;
      }
    }
    // With split control, passing can lose even at equal points: the next
    // player to start gets the next hold. A mobile army can break that race.
    const enemy = other(id);
    const heldBy = (seat: PlayerId) =>
      state.battlefields.filter((field) => field.controller === seat && !field.contested);
    const ownFields = heldBy(id);
    const enemyFields = heldBy(enemy);
    if (checkFieldPressure && enemyFields.length) {
      // Reward a staging force that can take a held field and survive the fight.
      let bestMargin = -8;
      for (const field of enemyFields) {
        const blockers = units(state, enemy, field.id);
        const guard = blockers.reduce(
          (n, c) => n + might(state, c) + keyword(state, c, "shield"),
          0,
        );
        const pressure = army
          .filter((c) => c.location !== field.id && standardMoveConnected(state, c, field.id))
          .reduce((n, c) => n + might(state, c) + keyword(state, c, "assault"), 0);
        bestMargin = Math.max(bestMargin, Math.min(5, pressure - guard));
      }
      value += 3 * bestMargin;
    }
    if (ownFields.length && enemyFields.length) {
      const turnsToWinByHolding = (seat: PlayerId, fields: number) =>
        2 * Math.ceil((target - state.players[seat].points) / fields) -
        Number(state.turnPlayer !== seat);
      const enemyTurns = turnsToWinByHolding(enemy, enemyFields.length);
      // Staging needs one more own turn. An immediate losing hold instead
      // requires a line that can win or clear a battlefield this turn.
      if (enemyTurns > 1 && turnsToWinByHolding(id, ownFields.length) > enemyTurns) {
        let pressure = 0;
        for (const field of enemyFields) {
          const defense = units(state, enemy, field.id).reduce(
            (sum, card) => sum + might(state, card),
            0,
          );
          const attack = army.reduce(
            (sum, card) =>
              card.location !== field.id && standardMoveConnected(state, card, field.id)
                ? sum + might(state, card)
                : sum,
            0,
          );
          pressure = Math.max(pressure, Math.min(1, attack / (defense + 1)));
        }
        value -= (1 - pressure) * (18 + 48 / Math.max(1, enemyTurns));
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
function* proposals(state: GameState, player: PlayerId, reviewSafety = false): Generator<Action> {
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
    for (const first of targets) {
      const rest = targets.filter((id) => id !== first);
      yield { type: "assignDamage", order: [first, ...rest] };
      if (reviewSafety) {
        // Choosing only the first casualty can strand the remaining damage
        // on a large survivor. Also try finishing the smaller units first.
        const remainingMight = (id: string) =>
          Math.max(1, might(state, state.cards[id]) - state.cards[id].damage);
        yield {
          type: "assignDamage",
          order: [first, ...rest.sort((a, b) => remainingMight(a) - remainingMight(b))],
        };
      }
    }
  }
  if (!state.prompt && state.phase !== "mulligan") {
    yield state.chain.length || state.showdown ? { type: "pass" } : { type: "endTurn" };
    // The review planner retains and validates complete payment paths.
    // Ordinary search funds the intended action directly below.
    if (reviewSafety) {
      const seenRunes = new Set<string>();
      for (const card of board(state, player)) {
        if (definition(card).kind !== "rune") continue;
        const key = `${card.cardId}:${card.ready}`;
        if (seenRunes.has(key)) continue;
        seenRunes.add(key);
        if (card.ready) yield { type: "rune", card: card.id, mode: "energy" };
        if (powerAllowed(card.id)) yield { type: "rune", card: card.id, mode: "power" };
      }
    }
    if (!state.chain.length && !state.showdown) {
      const ready = units(state, player).filter((card) => card.ready);
      const capacity =
        state.players[player].energy +
        board(state, player).filter((card) => definition(card).kind === "rune" && card.ready)
          .length;
      if (!reviewSafety) {
        const equipment = ornnEquipmentProposal(state, player);
        if (equipment) yield equipment;
      }
      const availableUnits = [...state.players[player].hand, state.players[player].chosenChampion]
        .flatMap((key) => (key && state.cards[key] ? [state.cards[key]] : []))
        .filter(
          (card) =>
            (card.zone === "hand" || card.zone === "champion") &&
            definition(card).kind === "unit" &&
            definition(card).cost.energy <= capacity,
        )
        .sort((a, b) => might(state, b) - might(state, a));
      const seen = new Set<string>();
      for (const card of availableUnits) {
        if (seen.has(card.cardId)) continue;
        seen.add(card.cardId);
        if (seen.size > 2) break;
        // Put a reachable deployment in the first candidate slice. The
        // reducer still checks discounts, additional costs and entry choices.
        for (const action of playActions(state, player, card)) {
          if (action.type === "play" && !action.accelerate) {
            yield action;
            break;
          }
        }
      }
      for (const field of state.battlefields) {
        const eligible = ready.filter(
          (card) => card.location !== field.id && standardMoveConnected(state, card, field.id),
        );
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
  for (const action of candidateActions(state, player, { interleavePlays: true })) {
    if (reserveLilliaAttacker(state, player, action)) continue;
    // Preserve development resources instead of cycling a pure pump through an
    // unopposed conquest that already succeeds. Zero-Might attackers and real
    // combat still need their pumps; movement/removal spells remain candidates.
    if (
      !reviewSafety &&
      action.type === "play" &&
      !state.chain.some(
        (item) =>
          item.controller !== player &&
          (item.targets.flat().some((target) => state.cards[target.id]?.controller === player) ||
            // Area damage and fights need not target the endangered unit.
            // Keep their responses even when only a source or field is targeted.
            [...immediateEffects(item.ability.effects)].some((effect) =>
              ["damage", "splitDamage", "fight", "kill"].includes(effect.type),
            )),
      ) &&
      (!state.showdown || units(state, other(player), state.showdown.location).length === 0) &&
      (action.targets?.flat().length ?? 0) > 0 &&
      action.targets!.flat().every((id) => {
        const target = state.cards[id];
        return target?.controller === player && !target.ready && might(state, target) > 0;
      })
    ) {
      const effects = [
        ...immediateEffects(definition(state.cards[action.card]).behavior?.effects ?? []),
      ];
      const capacity =
        state.players[player].energy +
        board(state, player).filter((c) => definition(c).kind === "rune" && c.ready).length;
      if (
        effects.some((e) => e.type === "modify" && typeof e.amount === "number" && e.amount > 0) &&
        effects.every((e) => ["modify", "draw", "ifCard"].includes(e.type)) &&
        state.players[player].hand.some((id) => {
          const d = definition(state.cards[id]);
          return d.kind === "unit" && d.cost.power === 0 && d.cost.energy <= capacity;
        })
      )
        continue;
    }
    // Vex can select Stranger's free destination now. If a target costs Power,
    // fund that choice with its native payment instead of banking unrelated runes.
    if (
      !reviewSafety &&
      action.type === "rune" &&
      state.prompt?.type === "targets" &&
      state.prompt.trigger.source.cardId === "rad-107-167" &&
      board(state, player).some(
        (card) => card.zone === "legend" && card.cardId === "unl-193-219" && !card.createdBy,
      )
    )
      continue;
    if (action.type === "rune" && !state.prompt && !reviewSafety) continue;
    if (action.type === "rune" && action.mode === "power" && !powerAllowed(action.card)) continue;
    if (reviewSafety && action.type === "activate") {
      const source = state.cards[action.card];
      const ability =
        source &&
        activatedAbilities(state, source).find((option) => option.id === action.ability)?.ability;
      // An own-turn condition cannot become true while this chain resolves.
      // Do not spend an activation on a body whose only branches are inactive.
      // Other conditional effects remain in the native search.
      if (
        ability?.effects.length &&
        ability.effects.every(
          (effect) =>
            effect.type === "if" &&
            effect.condition === "yourTurn" &&
            !conditionMet(state, effect.condition, player, source) &&
            !effect.otherwise?.length,
        )
      )
        continue;
    }
    yield action;
  }
}
interface Node {
  state: GameState;
  first: Action;
  // Paid plans can share a first rune command but have different intended plays.
  rootAction?: Action;
  score: number;
  seen: ReadonlySet<string>;
  ply: number;
  evaluationState: GameState;
  projectionIncomplete?: boolean;
  path?: { player: PlayerId; action: Action; before: GameState; after: GameState }[];
  resourceNeed?: { kind: "energy" | "power"; remaining: number; domains: string[] };
}

/** Baron creates a battlefield on entry. Price the complete play before a
 * short search can end the turn with ten available Energy and Baron in hand. */
function rivenBaronPlay(state: GameState, player: PlayerId, reserveNode: () => boolean) {
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.prompt ||
    state.showdown ||
    state.chain.length ||
    state.suspendedAction
  )
    return;
  const owner = state.players[player];
  const baron = owner.hand
    .map((id) => state.cards[id])
    .find((card) => card.cardId === "unl-147-219");
  if (!baron) return;
  const permanents = board(state, player);
  if (
    !permanents.some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
    )
  )
    return;
  const location =
    state.battlefields.find((field) => field.controller === player)?.id ?? base(player);
  const action: Extract<Action, { type: "play" }> = { type: "play", card: baron.id, location };
  // The chosen battlefield and queued grants can both change the native
  // price. Quote the full play before committing any permanent rune.
  if (!reserveNode()) return;
  const price = previewPlayPrice(state, player, action);
  if (!price) return;
  const cost = { ...definition(baron).cost, ...price };
  const runes = permanents.filter((card) => definition(card).kind === "rune");
  if (owner.energy + runes.filter((card) => card.ready).length < cost.energy) return;
  const probe = (position: GameState, seat: PlayerId, command: Action) =>
    reserveNode() ? applyAction(position, seat, command) : null;
  const payment = preparePayment(state, player, cost, probe, true);
  if (!payment) return;
  const played = probe(payment.state, player, action);
  if (!played?.ok) return;
  return [...payment.path, { state: payment.state, action }];
}

function integer(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error(`Search limit must be an integer from 1 to ${max}`);
  return value;
}

const equipmentLegends: ReadonlySet<string> = new Set(["sfd-195-221", "sfd-189-221"]);

function useEquipmentDevelopment(state: GameState, options: ExpertOptions): boolean {
  if (
    !options.equipmentDevelopment ||
    !options.reviewSafety ||
    state.winner ||
    state.phase !== "main" ||
    state.prompt ||
    state.showdown ||
    state.chain.length ||
    state.turnPlayer !== state.priority ||
    state.suspendedAction
  )
    return false;
  const target = victoryScore(state);
  return (
    board(state, state.priority).some(
      (card) => card.zone === "legend" && !card.createdBy && equipmentLegends.has(card.cardId),
    ) &&
    (["p1", "p2"] as const).every((seat) => {
      const holds = state.battlefields.filter((field) => field.controller === seat).length;
      return state.players[seat].points + Math.max(1, holds) < target;
    })
  );
}

function equipmentDevelopmentLimits(options: ExpertOptions): SearchLimits {
  return {
    maxNodes: Math.min(40, integer(options.maxNodes, 2048, 100000)),
    depth: 10,
    beamWidth: 4,
    candidatesPerNode: 48,
    reviewSafety: false,
  };
}

function decideInProfile(
  state: GameState,
  options: ExpertOptions,
  developing: boolean,
): ExpertDecision {
  const effectiveLimits = developing ? equipmentDevelopmentLimits(options) : undefined;
  const decision = decideFixedProfile(state, effectiveLimits ?? options);
  const result = effectiveLimits ? { ...decision, effectiveLimits } : decision;
  if (!options.equipmentDevelopment || !options.reviewSafety || !result.paymentPlan) return result;
  // A grouped payment and its queued continuation must stop at a profile switch.
  const boundary = result.paymentPlan.findIndex(
    (step) => useEquipmentDevelopment(step.state, options) !== developing,
  );
  return boundary < 0 ? result : { ...result, paymentPlan: result.paymentPlan.slice(0, boundary) };
}

export function decideRiftboundExpert(
  state: GameState,
  options: ExpertOptions = {},
): ExpertDecision {
  return decideInProfile(state, options, useEquipmentDevelopment(state, options));
}

/** Deterministic beam planning with adversarial greedy replies and a separate
 * continuation budget. Takes authoritative state: never use a redacted view here.
 * The node budget counts failed commands too, not just legal search edges. */
function decideFixedProfile(state: GameState, options: ExpertOptions): ExpertDecision {
  if (state.winner) throw new Error("Cannot choose an action in a finished game");
  const maxNodes = integer(options.maxNodes, 2048, 100000);
  const depth = integer(options.depth, 10, 40);
  const width = integer(options.beamWidth, 4, 16);
  const candidateLimit = integer(options.candidatesPerNode, 48, 512);
  const player = actor(state);
  const legends = board(state, player).filter((card) => card.zone === "legend" && !card.createdBy);
  const riven = legends.some((card) => card.cardId === "rad-149-167");
  const lilliaLegend = legends.some((card) => card.cardId === "unl-189-219");
  const vex = legends.some((card) => card.cardId === "unl-193-219");
  const checkFieldPressure = !options.reviewSafety && vex;
  // Projected replies by another legend keep that legend's position estimate.
  function fieldEstimate(position: GameState, seat: PlayerId) {
    if (seat !== player && checkFieldPressure) {
      const supported = board(position, seat).some(
        (c) =>
          c.zone === "legend" &&
          !c.createdBy &&
          ["rad-149-167", "unl-189-219", "unl-193-219"].includes(c.cardId),
      );
      if (!supported) return evaluateRiftbound(position, seat);
    }
    return evaluateWithFieldPlans(position, seat, checkFieldPressure);
  }
  let nodes = 0;
  let opponentNodes = 0;
  let reachedDepth = 0;
  if (lilliaLegend && !options.reviewSafety && state.phase === "mulligan") {
    const opener = lilliaOpening(state, player, (action) => {
      if (nodes >= Math.min(16, maxNodes - 1)) return;
      nodes++;
      return applyAction(state, player, action);
    });
    if (opener)
      return {
        ...opener,
        nodes,
        opponentNodes,
        depth: 1,
        exhausted: false,
        informationPolicy: "oracle",
      };
  }
  const mulligan = options.reviewSafety
    ? riven
      ? rivenReviewMulligan(state, player)
      : vexReviewMulligan(state, player)
    : rivenMulligan(state, player);
  if (mulligan) {
    nodes++;
    if (applyAction(state, player, mulligan).ok)
      return {
        action: mulligan,
        nodes,
        opponentNodes,
        depth: 1,
        exhausted: nodes >= maxNodes,
        informationPolicy: "oracle",
        score: 0,
      };
  }

  const trigger = state.prompt?.type === "targets" ? state.prompt.trigger : undefined;
  // Quick refills a small hand. Review can search the cost of exhausting Gloomist.
  if (
    !options.reviewSafety &&
    trigger?.controller === player &&
    trigger.source.cardId === "unl-193-219" &&
    trigger.ability.optional &&
    trigger.ability.exhaust &&
    trigger.ability.effects.some((effect) => effect.type === "draw") &&
    state.battlefields.some((field) => field.controller === other(player)) &&
    state.players[player].hand.length <= 4 &&
    state.players[player].deck.length > 2
  ) {
    const action: Action = { type: "chooseTargets", targets: [], payCost: true };
    nodes++;
    if (applyAction(state, player, action).ok)
      return {
        action,
        nodes,
        opponentNodes,
        depth: 1,
        exhausted: nodes >= maxNodes,
        informationPolicy: "oracle",
        score: 0,
      };
  }
  if (
    trigger?.source.cardId === "rad-105-167" &&
    trigger.ability.modes?.[0]?.effects.some(
      (effect) => effect.type === "token" && effect.cardId === "unl-t05",
    ) &&
    !state.players[player].power.chaos &&
    !state.players[player].power.universal &&
    (!options.reviewSafety ||
      board(state, player).some(
        (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
      ))
  ) {
    // A Chaos rune can be recycled even when exhausted. A ready Add
    // ability must produce Power that the optional draw can actually spend.
    const canProducePower = board(state, player).some(
      (card) =>
        (definition(card).kind === "rune" && definition(card).domains.includes("chaos")) ||
        activatedAbilities(state, card).some(({ ability, id, usageId }) => {
          if ((ability.exhaust && !card.ready) || ability.timing !== "reaction") return false;
          if (!options.reviewSafety) return hasAddEffect(ability.effects);
          if (ability.oncePerTurn && card.usedAbilities?.includes(usageId ?? id)) return false;
          if (!conditionMet(state, ability.condition, player, card)) return false;
          return [...immediateEffects(ability.effects)].some(
            (effect) =>
              effect.type === "add" &&
              (effect.power === "chaos" || effect.power === "universal") &&
              !effect.spellsOnly &&
              !effect.gearOnly &&
              !effect.unitOrGearPlaysOnly,
          );
        }),
    );
    if (!canProducePower) {
      const action: Action = { type: "chooseTargets", modes: [0], targets: [] };
      nodes++;
      if (applyAction(state, player, action).ok)
        return {
          action,
          nodes,
          opponentNodes,
          depth: 1,
          exhausted: nodes >= maxNodes,
          informationPolicy: "oracle",
          score: 0,
        };
    }
  }
  const scoringBudget = Math.min(64, Math.floor(maxNodes / 2));
  const scoringProbe = (position: GameState, seat: PlayerId, action: Action) => {
    if (nodes >= scoringBudget) return null;
    nodes++;
    if (seat !== player) opponentNodes++;
    if (action.type !== "play") return applyAction(position, seat, action);
    const { result, shortfall, preferredPowerDomains } = inspectActionPayment(
      position,
      seat,
      action,
      { includeActionMetadata: true },
    );
    return { ...result, shortfall, preferredPowerDomains };
  };
  const conquest = findWinningOpenConquest(state, player, scoringProbe);
  if (conquest)
    return {
      ...conquest,
      nodes,
      opponentNodes,
      informationPolicy: "oracle",
      exhausted: nodes >= maxNodes,
    };
  const blitzTarget = rivenBlitzcrankTarget(state, player, scoringProbe);
  if (blitzTarget)
    return {
      action: blitzTarget,
      nodes,
      opponentNodes,
      depth: 1,
      score: 0,
      informationPolicy: "oracle",
      exhausted: nodes >= maxNodes,
    };
  if (!options.reviewSafety && maxNodes >= 40) {
    const limit = Math.min(34, maxNodes - 6);
    const plan = lilliaSpriteFlow(
      state,
      player,
      (position, seat, action) => {
        if (nodes >= limit) return null;
        nodes++;
        if (seat !== player) opponentNodes++;
        return applyAction(position, seat, action);
      },
      (position, action) => {
        if (nodes >= limit) return;
        nodes++;
        return previewPlayPrice(position, player, action);
      },
    );
    if (plan)
      return {
        action: plan[0]!.action,
        paymentPlan: plan,
        depth: plan.length,
        nodes,
        opponentNodes,
        exhausted: false,
        informationPolicy: "oracle",
        score: 0,
      };
  }
  const lilliaBudget = Math.min(12, maxNodes - 12);
  const lillia = lilliaCombatPlan(
    state,
    player,
    (position, seat, action) => {
      if (nodes >= lilliaBudget) return null;
      nodes++;
      return applyAction(position, seat, action);
    },
    options.reviewSafety,
  );
  if (lillia)
    return {
      action: lillia[0]!.action,
      paymentPlan: lillia,
      depth: lillia.length,
      nodes,
      opponentNodes,
      exhausted: false,
      informationPolicy: "oracle",
      score: 0,
    };
  const quotePlay = (limit: number) => (action: Extract<Action, { type: "play" }>) => {
    if (nodes >= limit) return;
    nodes++;
    return previewPlayPrice(state, player, action);
  };
  const bladeLimit = Math.min(20, maxNodes - 12);
  const blade = rivenBladePlan(
    state,
    player,
    (position, seat, action) => {
      if (nodes >= bladeLimit) return null;
      nodes++;
      return applyAction(position, seat, action);
    },
    quotePlay(bladeLimit),
  );
  if (blade)
    return {
      action: blade[0]!.action,
      paymentPlan: blade,
      depth: blade.length,
      nodes,
      opponentNodes,
      informationPolicy: "oracle",
      score: 0,
      exhausted: nodes >= maxNodes,
    };
  const attack =
    findScoringAttack(state, player, scoringProbe, riven && !options.reviewSafety) ??
    findDeckhandDevelopment(state, player, scoringProbe);
  if (attack)
    return { ...attack, nodes, opponentNodes, informationPolicy: "oracle", exhausted: false };
  const championLimit = Math.min(maxNodes - 8, nodes + 12);
  const champion = rivenChampionPlan(
    state,
    player,
    (position, seat, action) => {
      if (nodes >= championLimit) return null;
      nodes++;
      return applyAction(position, seat, action);
    },
    quotePlay(championLimit),
  );
  if (champion)
    return {
      action: champion[0]!.action,
      paymentPlan: champion,
      score: 0,
      depth: champion.length,
      nodes,
      opponentNodes,
      exhausted: nodes >= maxNodes,
      informationPolicy: "oracle",
    };
  if (options.reviewSafety) {
    const drawLimit = Math.min(maxNodes - 8, nodes + 9);
    const draw = rivenGoldDraw(
      state,
      player,
      (position, seat, action) => {
        if (nodes >= drawLimit) return null;
        nodes++;
        return applyAction(position, seat, action);
      },
      quotePlay(drawLimit),
    );
    if (draw)
      return {
        action: draw[0]!.action,
        paymentPlan: draw,
        depth: draw.length,
        nodes,
        opponentNodes,
        exhausted: false,
        informationPolicy: "oracle",
        score: 0,
      };
  }
  if (!options.reviewSafety) {
    const baronLimit = Math.min(maxNodes - 3, nodes + 18);
    const baronPlan = rivenBaronPlay(state, player, () => {
      if (nodes >= baronLimit) return false;
      nodes++;
      return true;
    });
    if (baronPlan)
      return {
        action: baronPlan[0]!.action,
        paymentPlan: baronPlan,
        depth: baronPlan.length,
        nodes,
        opponentNodes,
        score: 0,
        informationPolicy: "oracle",
        exhausted: false,
      };
    // Compare Hide and Equip before the small root search fills with other card plays.
    const planBudget = Math.min(maxNodes - 12, nodes + 12);
    const quickProbe = (position: GameState, seat: PlayerId, action: Action) => {
      if (nodes >= planBudget) return null;
      nodes++;
      return applyAction(position, seat, action);
    };
    const plan =
      vexDevelopmentPlan(state, player, quickProbe, quotePlay(planBudget)) ??
      evelynnHiddenPlan(state, player, quickProbe) ??
      ireliaEquipmentPlan(state, player, quickProbe, quotePlay(planBudget)) ??
      lilliaSpritePlan(state, player, quickProbe);
    if (plan)
      return {
        action: plan[0]!.action,
        paymentPlan: plan,
        depth: 1,
        nodes,
        opponentNodes,
        exhausted: nodes >= maxNodes,
        informationPolicy: "oracle",
        score: 0,
      };
  }
  // Ordinary beam search returns only a command. Its branches can omit the old
  // journal after the native tactical planners have saved exact payment states.
  // Suspended actions keep their checkpoint and journal for native rewind.
  if (!options.reviewSafety && !state.suspendedAction) state = { ...state, events: [] };
  if (options.reviewSafety) {
    // Different branches can reconstruct the same authoritative state. Cache
    // exact states, including their journals, so reusing a native result keeps
    // payment prefixes and event history identical as well as saving probes.
    const stateKeys = new WeakMap<GameState, string>();
    const stateKey = (position: GameState) => {
      let serialized = stateKeys.get(position);
      if (serialized === undefined) {
        serialized = JSON.stringify(position);
        stateKeys.set(position, serialized);
      }
      return serialized;
    };
    const cached = new Map<string, Map<string, ReturnType<typeof applyAction>>>();
    const key = (seat: PlayerId, action: Action) => `${seat}:${JSON.stringify(action)}`;
    const record = (position: GameState, seat: PlayerId, action: Action) => {
      const result = applyAction(position, seat, action);
      const positionKey = stateKey(position);
      const actions = cached.get(positionKey) ?? new Map();
      actions.set(key(seat, action), result);
      cached.set(positionKey, actions);
      return result;
    };
    const holdThreat =
      !state.showdown &&
      state.turnPlayer === player &&
      state.players[other(player)].points +
        state.battlefields.filter((field) => field.controller === other(player)).length >=
        victoryScore(state);
    // Several hold defenders often need a combination. Give those positions
    // a short one-play check, then preserve work for complete sequences.
    // Single-defender and combat rescues keep their larger response share.
    // Both helpers still verify the threat and every command with the reducer.
    const defendedHold =
      holdThreat &&
      state.battlefields.some(
        (field) =>
          field.controller === other(player) && units(state, other(player), field.id).length > 1,
      );
    const tacticLimit = Math.floor(maxNodes / (defendedHold ? 3 : 2));
    const tactic = findReviewRescuePlay(
      state,
      player,
      (position, seat, action) => {
        const existing = cached.get(stateKey(position))?.get(key(seat, action));
        if (existing) return existing;
        if (nodes >= tacticLimit) return null;
        nodes++;
        if (seat !== player) opponentNodes++;
        return record(position, seat, action);
      },
      (position) => fieldEstimate(position, player),
    );
    // Keep established one-play defenses. On our turn, saving material can
    // still concede the next hold; allow a complete winning continuation.
    const sequence =
      tactic &&
      (tactic.winner === player ||
        state.turnPlayer !== player ||
        (!state.chain.length && !state.showdown))
        ? undefined
        : findReviewSequence(
            state,
            player,
            (position, seat, action) => {
              const existing = cached.get(stateKey(position))?.get(key(seat, action));
              if (existing) return existing;
              if (nodes >= maxNodes - 64) return null;
              nodes++;
              if (seat !== player) opponentNodes++;
              return record(position, seat, action);
            },
            (position) => fieldEstimate(position, player),
            !tactic,
          );
    const chosen = sequence ?? tactic;
    if (chosen)
      return {
        action: chosen.path[0]!.action,
        paymentPlan: chosen.path,
        score: chosen.score,
        nodes,
        opponentNodes,
        depth: chosen.path.length,
        exhausted: false,
        informationPolicy: "oracle",
      };
  }
  if (options.reviewSafety) {
    const defenseLimit = Math.min(nodes + Math.floor(maxNodes / 2), Math.max(0, maxNodes - 128));
    const defense = findReviewHoldDefense(
      state,
      player,
      (position, seat, action) => {
        if (nodes >= defenseLimit) return null;
        nodes++;
        if (seat !== player) opponentNodes++;
        return applyAction(position, seat, action);
      },
      (position) => fieldEstimate(position, player),
    );
    if (defense)
      return {
        action: defense.path[0]!.action,
        paymentPlan: defense.path,
        score: defense.score,
        nodes,
        opponentNodes,
        depth: defense.path.length,
        exhausted: false,
        informationPolicy: "oracle",
      };
    const developmentLimit = Math.min(maxNodes - 64, nodes + 16);
    const develop = (position: GameState, seat: PlayerId, action: Action) => {
      if (nodes >= developmentLimit) return null;
      nodes++;
      return applyAction(position, seat, action);
    };
    const development =
      vexDevelopmentPlan(state, player, develop, quotePlay(developmentLimit)) ??
      reviewHoldEquipmentPlan(state, player, develop, quotePlay(developmentLimit)) ??
      lilliaSpritePlan(state, player, develop);
    if (development)
      return {
        action: development[0]!.action,
        paymentPlan: development,
        depth: development.length,
        nodes,
        opponentNodes,
        exhausted: nodes >= maxNodes,
        informationPolicy: "oracle",
        score: 0,
      };
  }
  let guardNodes = 0;
  const probe = (position: GameState, seat: PlayerId, action: Action) => {
    if (guardNodes >= 128 || nodes >= maxNodes - 64) return null;
    guardNodes++;
    nodes++;
    if (seat !== player) opponentNodes++;
    return applyAction(position, seat, action);
  };
  const powerUseful = !options.reviewSafety || canUseMorePower(state, player, probe);
  const energyUseful = !options.reviewSafety || canUseMoreEnergy(state, player, probe);
  const completedPlans = new Map<string, Node>();
  const reserveField =
    state.phase === "main" &&
    state.turnPlayer === player &&
    !state.prompt &&
    !state.showdown &&
    !state.chain.length &&
    hasVexLegend(state, player) &&
    state.battlefields.find((field) => field.controller === player && !field.contested);
  const reserveForDeployment = (position: GameState) => {
    if (!reserveField || position.winner) return 0;
    const held = position.battlefields.find(
      (field) => field.id === reserveField.id && field.controller === player,
    );
    if (!held) return 0;
    const army = units(position, player);
    const deployed = army.some(
      (c) =>
        c.location === base(player) &&
        ["hand", "champion"].includes(state.cards[c.id]?.zone) &&
        might(position, c) >= 3,
    );
    return deployed ? vexReserveValue(position, player, army, held) : 0;
  };
  const estimate = (position: GameState): number => {
    const material = fieldEstimate(position, player) + reserveForDeployment(position);
    if (position.winner) return material;
    // New exhausted units cannot act within many short search branches. Keep
    // their development value rather than rewarding a hand of unplayed units.
    const value =
      material + 5 * (units(position, player).length - units(position, other(player)).length);
    if (!options.reviewSafety) return value;
    // In a short search, floating Power can push a payment branch above a
    // completed play even when that Power is never spent. Value its result,
    // not the temporary pool; a retained rune still has its permanent value.
    const power = (seat: PlayerId) =>
      Object.values(position.players[seat].power).reduce((sum, amount) => sum + amount, 0);
    // Near the opponent's final point, reinforcing against their ready army
    // must outweigh preparing an attack for our following turn. Deployment
    // probes use the next turn boundary, including the opponent's hold point.
    const coverage = (seat: PlayerId) =>
      reviewDefensiveCoverage(position, seat) *
      (position.players[other(seat)].points >= victoryScore(position) - 1 ? 3 : 0.75);
    return (
      value -
      (power(player) - power(other(player))) * floatingPowerValue +
      coverage(player) -
      coverage(other(player)) +
      2 * (reviewAttackReach(position, player) - reviewAttackReach(position, other(player)))
    );
  };
  const optionalTargets = (position: GameState) =>
    position.prompt?.type === "targets" && position.prompt.trigger.ability.optional === true;
  const projectionIncomplete = (position: GameState) =>
    !position.winner &&
    (position.chain.length > 0 || Boolean(position.showdown) || optionalTargets(position)) &&
    (!position.prompt ||
      position.prompt.type === "damage" ||
      (options.reviewSafety && isReviewRuneRecycle(position)) ||
      optionalTargets(position));
  const project = (position: GameState, budget: number) => {
    let projected = position;
    let resolutions = 0;
    let optionalChoices = 0;
    const resolutionLimit = options.reviewSafety ? 12 : 8;
    // Two pending effects plus combat can need twelve commands once death
    // triggers and conquest finish. Do not rank that line as incomplete just
    // because a losing combat closes sooner. Optional choices have four extra
    // slots; every resolution still consumes the shared node budget.
    for (
      let step = 0;
      step < resolutionLimit + 4 &&
      resolutions < resolutionLimit &&
      nodes < budget &&
      !projected.winner;
      step++
    ) {
      if (!projected.chain.length && !projected.showdown && !optionalTargets(projected)) break;
      if (
        projected.prompt &&
        projected.prompt.type !== "damage" &&
        !(options.reviewSafety && isReviewRuneRecycle(projected)) &&
        !optionalTargets(projected)
      )
        break;
      if (optionalTargets(projected)) {
        if (optionalChoices++ >= 4) break;
      } else resolutions++;
      const responder = actor(projected);
      // An optional entry/move trigger is not a completed combat. Project its
      // legal decline; normal search still explores paying/selecting targets.
      const settling: Iterable<Action> = optionalTargets(projected)
        ? [{ type: "chooseTargets", targets: [], payCost: false }]
        : projected.prompt
          ? candidateActions(projected, responder)
          : [{ type: "pass" }];
      let settled: GameState | undefined;
      for (const action of settling) {
        if (!["pass", "assignDamage", "chooseCards", "chooseTargets"].includes(action.type)) break;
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
    return projected;
  };
  const deploymentLimit = Math.min(maxNodes - 64, nodes + Math.floor(maxNodes / 6));
  const deploymentProbe = (position: GameState, seat: PlayerId, action: Action) => {
    if (nodes >= deploymentLimit) return null;
    nodes++;
    if (seat !== player) opponentNodes++;
    return applyAction(position, seat, action);
  };
  const deployments: Node[] = [];
  if (
    options.reviewSafety &&
    !state.prompt &&
    !state.chain.length &&
    !state.showdown &&
    state.phase === "main"
  ) {
    const stopped = reviewTurnBoundary(state, player, deploymentProbe, true);
    if (stopped) {
      const baseline = estimate(stopped);
      for (const plan of reviewDeployments(
        state,
        player,
        deploymentProbe,
        (position) => project(position, deploymentLimit),
        true,
      )) {
        deployments.push({
          state: plan.state,
          evaluationState: plan.evaluationState,
          first: plan.path[0]!.action,
          // New exhausted runes supply capacity on the next two own turns,
          // beyond this short search. Floating Energy is still not growth.
          score:
            estimate(plan.evaluationState) +
            (plan.evaluatedAtTurnEnd ? 0 : baseline - estimate(state)) +
            plan.resourceGrowth * 1.3,
          ply: plan.path.length,
          seen: new Set(),
          path: plan.path.map((step, index) => ({
            player,
            action: step.action,
            before: step.state,
            after: plan.path[index + 1]?.state ?? plan.state,
          })),
        });
      }
    }
  }
  const selectBeam = (input: Node[]): Node[] => {
    const seen = new Set<string>();
    const distinct = input.filter((node) => {
      const key = JSON.stringify(node.rootAction ?? node.first);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const selected = distinct.slice(0, width);
    const stop = distinct.find(
      (node) => node.first.type === "endTurn" || node.first.type === "pass",
    );
    if (width > 1 && stop && !selected.includes(stop)) selected[selected.length - 1] = stop;
    return selected;
  };
  let nonResourceFallback: Node | undefined;
  const attempt = (position: GameState, turn: PlayerId, action: Action, budget: number) => {
    if (nodes >= budget) return;
    nodes++;
    if (turn !== player) opponentNodes++;
    const { result, shortfall, preferredPowerDomains } = inspectActionPayment(
      position,
      turn,
      action,
      { includeActionMetadata: options.reviewSafety },
    );
    return { ...result, shortfall, preferredPowerDomains };
  };
  // Fund the native unmet requirement first, within the global probe budget.
  // Printed domains cannot describe additional, alternate, Equip or replacement costs.
  const fund = (position: GameState, turn: PlayerId, action: Action, budget: number) => {
    const limit = budget;
    const initial = attempt(position, turn, action, limit);
    if (!initial) return;
    if (initial.ok) return { state: initial.state, first: action, commands: 1 };
    if (
      ![
        "play",
        "activate",
        "hide",
        "move",
        "chooseTargets",
        "payEquip",
        "payDeathReplacement",
        "payEffect",
        "payPower",
        "payEnergy",
      ].includes(action.type)
    )
      return;
    const queue = [{ state: position, first: action, commands: 0, diagnostic: initial }];
    while (queue.length && nodes < limit) {
      const current = queue.pop()!;
      if (current.commands >= 24) continue;
      const { shortfall, preferredPowerDomains } = current.diagnostic;
      if (!shortfall) continue;
      const energy = shortfall === "energy";
      // Pay gear Power with Ornn before consuming a permanent rune.
      if (
        !options.reviewSafety &&
        !energy &&
        (action.type === "activate" || action.type === "play") &&
        current.state.cards[action.card] &&
        definition(current.state.cards[action.card]).kind === "gear"
      ) {
        const forge = board(current.state, turn).find((c) => c.cardId === "sfd-189-221" && c.ready);
        if (forge) {
          const payment: Action = { type: "activate", card: forge.id, ability: 0 };
          const paid = attempt(current.state, turn, payment, limit);
          if (paid?.ok) {
            const first = current.commands === 0 ? payment : current.first;
            const commands = current.commands + 1;
            const result = attempt(paid.state, turn, action, limit);
            if (!result) return;
            if (result.ok) return { state: result.state, first, commands: commands + 1 };
            if (result.shortfall) {
              queue.push({ state: paid.state, first, commands, diagnostic: result });
              continue;
            }
          }
        }
      }
      const runes = board(current.state, turn).filter(
        (rune) => definition(rune).kind === "rune" && (!energy || rune.ready),
      );
      const preferred = (rune: CardInstance) =>
        definition(rune).domains.some((domain) => preferredPowerDomains?.includes(domain));
      runes.sort(
        (a, b) => Number(preferred(b)) - Number(preferred(a)) || Number(a.ready) - Number(b.ready),
      );
      const seen = new Set<string>();
      const continuations: typeof queue = [];
      for (const rune of energy ? runes.slice(0, 1) : runes) {
        const key = `${rune.cardId}:${rune.ready}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const payment: Action = { type: "rune", card: rune.id, mode: energy ? "energy" : "power" };
        const paid = attempt(current.state, turn, payment, limit);
        if (!paid?.ok) continue;
        const first = current.commands === 0 ? payment : current.first;
        const commands = current.commands + 1;
        // Resource triggers must resolve through ordinary decisions before
        // continuing a payment. Never skip a changed actor or prompt.
        if (actor(paid.state) !== turn || paid.state.prompt?.type !== position.prompt?.type)
          return { state: paid.state, first, commands };
        const result = attempt(paid.state, turn, action, limit);
        if (!result) return;
        if (result.ok) return { state: result.state, first, commands: commands + 1 };
        continuations.push({ state: paid.state, first, commands, diagnostic: result });
      }
      // Follow the native unmet requirement first. Breadth-first combinations
      // of unrelated domains can exhaust a budget before a long legal payment.
      queue.push(...continuations.reverse());
    }
  };
  // Lillia can let her own trigger resolve before spending a combat trick
  // on an enemy that is still at base. Discipline may still draw a needed
  // card when Lillia has no unit of her own to target.
  const lilliaReacting = lilliaLegend && state.chain.at(-1)?.controller === player;
  const unopposedLilliaAttack =
    !options.reviewSafety &&
    lilliaLegend &&
    state.showdown?.attacker === player &&
    !units(state, other(player), state.showdown.location).length;
  const pumpsOpponent = (position: GameState, seat: PlayerId, action: Action) => {
    if (
      (!riven && !lilliaReacting && !unopposedLilliaAttack) ||
      seat !== player ||
      action.type !== "play"
    )
      return false;
    const spell = position.cards[action.card]?.cardId;
    const targetId = action.targets?.[0]?.[0];
    const target = targetId ? position.cards[targetId] : undefined;
    if (!target || target.controller !== other(seat)) return false;
    const rivenDiscipline = riven && spell === "ogn-058-298";
    // A pump on an opposing unit at base cannot improve an unopposed conquest.
    // Outside this window, Discipline can still cycle through a zero-Might Crab.
    const lilliaBoost =
      target.location === base(other(seat)) &&
      (lilliaReacting || (unopposedLilliaAttack && might(position, target) > 0)) &&
      (spell === "ogn-058-298" || spell === "rad-032-167");
    return (
      (rivenDiscipline || lilliaBoost) &&
      !position.chain.some((item) => item.source.cardId === "sfd-145-221") &&
      units(position, seat).length > 0
    );
  };
  const expand = (node: Node, budget: number): Node[] => {
    const turn = actor(node.state);
    const result: Node[] = [];
    const actions = new Set<string>();
    const positions = new Set<string>();
    let attempted = 0;
    for (const action of proposals(node.state, turn, options.reviewSafety)) {
      if (pumpsOpponent(node.state, turn, action)) continue;
      if (node.ply === 0 && action.type === "rune" && action.mode === "energy" && !energyUseful)
        continue;
      if (node.ply === 0 && action.type === "rune" && action.mode === "power" && !powerUseful)
        continue;
      const key = JSON.stringify(action);
      if (actions.has(key)) continue;
      actions.add(key);
      if (nodes >= budget || attempted++ >= candidateLimit) break;
      const next = options.reviewSafety
        ? (() => {
            const result = attempt(node.state, turn, action, budget);
            return result?.ok ? { state: result.state, first: action, commands: 1 } : undefined;
          })()
        : fund(node.state, turn, action, budget);
      if (!next) continue;
      let resourceNeed = node.resourceNeed;
      if (options.reviewSafety && node.ply === 0 && action.type === "rune") {
        const previousPower = new Map(Object.entries(node.state.players[player].power));
        const domains = Object.entries(next.state.players[player].power)
          .filter(([domain, amount]) => amount > (previousPower.get(domain) ?? 0))
          .map(([domain]) => domain);
        resourceNeed = {
          kind: action.mode,
          domains,
          remaining:
            action.mode === "energy"
              ? next.state.players[player].energy
              : Object.entries(next.state.players[player].power).reduce(
                  (sum, [domain, amount]) => sum + (domains.includes(domain) ? amount : 0),
                  0,
                ),
        };
      } else if (
        resourceNeed &&
        turn === player &&
        !["pass", "endTurn"].includes(action.type) &&
        next.state.turn === node.state.turn
      ) {
        const need = resourceNeed;
        const amount = (position: GameState) =>
          need.kind === "energy"
            ? position.players[player].energy
            : Object.entries(position.players[player].power).reduce(
                (sum, [domain, value]) => sum + (need.domains.includes(domain) ? value : 0),
                0,
              );
        resourceNeed = {
          ...resourceNeed,
          remaining: resourceNeed.remaining + amount(next.state) - amount(node.state),
        };
      }
      const position = positionKey(next.state);
      if (node.seen.has(position) || positions.has(position)) continue;
      positions.add(position);
      const ply = node.ply + next.commands;
      // Prefer winning this turn to passing for a later hold. Command count
      // alone is misleading: a conquest can require several priority passes.
      // Price an unresolved fight after passes and damage, rather than treating
      // an exhausted attacker as if it will survive. This is a no-response
      // ordering estimate; normal search still explores spells and reactions.
      // All projection commands use the reducer and count against the same budget.
      const projected = project(next.state, budget);
      if (
        !options.reviewSafety &&
        action.type === "play" &&
        !node.state.prompt &&
        !node.state.chain.length &&
        !projected.prompt &&
        !projected.chain.length &&
        !projected.showdown &&
        projected.turn === node.state.turn &&
        !projected.winner
      ) {
        const permanentGain = board(projected, turn).some(
          (card) => node.state.cards[card.id]?.zone !== card.zone,
        );
        const tacticalGain =
          permanentGain ||
          units(projected, turn).some((card) => {
            const before = node.state.cards[card.id];
            return (
              !before ||
              before.zone !== "board" ||
              before.location !== card.location ||
              (card.ready && (!before.ready || might(projected, card) > might(node.state, before)))
            );
          });
        if (!tacticalGain && nodes + 2 <= budget) {
          const beforePlay = project(node.state, budget);
          const beforeEnd = attempt(beforePlay, turn, { type: "endTurn" }, budget);
          const afterEnd = attempt(projected, turn, { type: "endTurn" }, budget);
          if (
            beforeEnd?.ok &&
            afterEnd?.ok &&
            !afterEnd.state.winner &&
            fieldEstimate(afterEnd.state, turn) <= fieldEstimate(beforeEnd.state, turn) + 0.01
          )
            continue;
        }
      }
      const delay = (projected.turn - state.turn) * 100 + ply * 0.1;
      const terminalAdjustment = projected.winner
        ? projected.winner === player
          ? -delay
          : (projected.turn - state.turn) * 100 - ply * 0.1
        : 0;
      const unfinishedProjection = projectionIncomplete(projected);
      // Running out of projection work must not make a doomed attacker look
      // alive again. Keep a legal fallback, but do not rank partial resolution
      // above candidates whose consequences were actually evaluated.
      if (unfinishedProjection && result.length) continue;
      if (
        options.reviewSafety &&
        node.ply === 0 &&
        isUnansweredPureLoss(node.state, next.state, projected, turn, action, probe)
      )
        continue;
      result.push({
        state: next.state,
        first: reachedDepth === 0 ? next.first : node.first,
        rootAction: reachedDepth === 0 ? action : node.rootAction,
        score: unfinishedProjection ? node.score : estimate(projected) + terminalAdjustment,
        seen: new Set([...node.seen, position]),
        ply,
        evaluationState: projected,
        projectionIncomplete: unfinishedProjection,
        resourceNeed,
        path: options.reviewSafety
          ? [...(node.path ?? []), { player: turn, action, before: node.state, after: next.state }]
          : undefined,
      });
      // A useful plan may end here. Preserve it even if deeper greedy expansion
      // later wastes a resource and makes that same root action look worse.
      if (turn === player && (next.state.winner || next.state.turn > state.turn)) {
        const candidate = result[result.length - 1]!;
        const key = JSON.stringify(candidate.rootAction ?? candidate.first);
        const previous = completedPlans.get(key);
        if (!previous || candidate.score > previous.score) completedPlans.set(key, candidate);
      }
    }
    result.sort((a, b) => (turn === player ? b.score - a.score : a.score - b.score));
    if (node.ply === 0)
      nonResourceFallback = result.find((candidate) => candidate.first.type !== "rune");
    return turn === player
      ? node.ply === 0
        ? selectBeam(result)
        : result.slice(0, width)
      : result.slice(0, 1);
  };
  const initial: Node = {
    state,
    first: { type: "pass" },
    score: estimate(state),
    ply: 0,
    evaluationState: state,
    seen: new Set([positionKey(state)]),
  };
  // Root must get a full candidate slice even with a small requested budget.
  // Reserve enough native commands to finish each finalist's projection and
  // automatic turn boundary. Earlier search must not consume this comparison.
  const ambushReply =
    options.reviewSafety &&
    state.players[player].hand.some((id) => {
      const card = definition(state.cards[id]);
      const capacity =
        state.players[player].energy +
        board(state, player).filter((unit) => definition(unit).kind === "rune" && unit.ready)
          .length;
      return (
        card.kind === "unit" &&
        card.cost.energy === capacity &&
        playLocations(state, player, card).some((location) =>
          state.battlefields.some(
            (field) => field.id === location && field.controller === other(player),
          ),
        )
      );
    });
  const enemyAmbush =
    options.reviewSafety &&
    state.turnPlayer === player &&
    !state.prompt &&
    !state.chain.length &&
    !state.showdown &&
    hasReviewAmbushThreat(state, player);
  const searchLimit =
    maxNodes -
    (options.reviewSafety
      ? Math.min(Math.max(width * 21, ambushReply || enemyAmbush ? 224 : 0), maxNodes - 1)
      : Math.min(width * 21, Math.floor(maxNodes / 4)));
  // Near a winning hold, retain one enemy turn to see the terminal start trigger.
  // Otherwise compare completed own-turn plans before developing the next turn.
  const turnHorizon =
    state.turn +
    (!options.reviewSafety &&
    state.players[player].points +
      state.battlefields.filter((f) => f.controller === player).length >=
      victoryScore(state)
      ? 1
      : 0);
  let beam = expand(initial, searchLimit);
  // Spend the finalist reserve on the root if no candidate reached it.
  if (!beam.length && nodes < maxNodes) beam = expand(initial, maxNodes);
  if (!beam.length && state.prompt?.type === "effectPayment" && state.resolution) {
    // Funding the first option can consume every probe. A resolving effect
    // always permits declining its optional payment without spending a rune.
    return {
      action: { type: "payEffect", pay: false },
      score: estimate(state),
      nodes,
      opponentNodes,
      depth: 0,
      exhausted: nodes >= maxNodes,
      informationPolicy: "oracle",
    };
  }
  if (!beam.length) throw new Error("No legal action found within the expert search budget");
  // Keep the stronger immediate line when continuation paths converge. Later
  // beam ordering must not replace the root preference on an equal result.
  const rootOrder = new Map(beam.map((node, index) => [JSON.stringify(node.first), index]));
  reachedDepth = 1;
  const planningBudget = Math.max(nodes, Math.min(searchLimit, Math.floor(maxNodes * 0.7)));
  for (; reachedDepth < depth && nodes < planningBudget; reachedDepth++) {
    const next: Node[] = [];
    for (const node of beam) {
      if (node.state.winner || (node.state.turn > turnHorizon && node.state.phase !== "start"))
        next.push(node);
      else {
        const children = expand(node, planningBudget);
        next.push(...(children.length ? children : [node]));
      }
    }
    next.sort((a, b) => b.score - a.score);
    beam = selectBeam(next);
    if (beam.every((node) => node.state.winner)) break;
  }
  // Equal per-finalist reply budgets avoid giving only the first line scrutiny.
  const allowance = Math.floor((searchLimit - nodes) / beam.length);
  const checked = beam.map((node) => {
    const limit = nodes + allowance;
    let current = node;
    for (let step = 0; step < 6 && nodes < limit && !current.state.winner; step++) {
      if (current.state.turn > turnHorizon && current.state.phase !== "start") break;
      const next = expand(current, limit)[0];
      if (!next) break;
      current = next;
    }
    return current;
  });
  checked.push(...completedPlans.values());
  // Compare quiet plans at the same turn boundary, including losses.
  // Ignoring a losing boundary makes an unfinished deployment outrank the
  // same forced loss. Extra commands within that turn do not delay defeat.
  for (const node of checked) {
    if (node.projectionIncomplete) {
      node.evaluationState = project(node.evaluationState, maxNodes);
      node.projectionIncomplete = projectionIncomplete(node.evaluationState);
      if (!node.projectionIncomplete) {
        const position = node.evaluationState;
        const delay = (position.turn - state.turn) * 100 + node.ply * 0.1;
        node.score =
          estimate(position) +
          (position.winner
            ? position.winner === player
              ? -delay
              : (position.turn - state.turn) * 100 - node.ply * 0.1
            : 0);
      }
    }
    const position = node.evaluationState;
    const pendingStart = position.turn === state.turn + 1 && position.phase === "start";
    const settlingEnd = Boolean(
      options.reviewSafety && position.phase === "end" && position.turn === state.turn,
    );
    if (
      nodes >= maxNodes ||
      position.winner ||
      (!pendingStart && position.turn !== state.turn) ||
      (position.prompt &&
        !settlingEnd &&
        !(pendingStart && (options.reviewSafety || position.prompt.type === "orderTriggers"))) ||
      (!pendingStart && !settlingEnd && position.chain.length) ||
      position.showdown
    )
      continue;
    const ended = reviewTurnBoundary(
      position,
      player,
      (next, seat, action) => {
        if (nodes >= maxNodes) return null;
        nodes++;
        if (seat !== player) opponentNodes++;
        return applyAction(next, seat, action);
      },
      options.reviewSafety,
    );
    if (ended) {
      node.evaluationState = ended;
      const delay = (ended.turn - state.turn) * 100 + (node.ply + 1) * 0.1;
      node.score =
        estimate(ended) +
        (ended.winner
          ? ended.winner === player
            ? -delay
            : (ended.turn - state.turn) * 100 - (node.ply + 1) * 0.1
          : 0);
    }
  }
  if (options.reviewSafety) checked.push(...deployments);
  const paymentPrefix = (selected: Node): ExpertDecision["paymentPlan"] => {
    if (selected.first.type !== "rune" || !selected.path?.length) return;
    const first = selected.path[0]!;
    const kind = selected.first.mode;
    const previousPower = new Map(Object.entries(first.before.players[player].power));
    const powerDomains = Object.entries(first.after.players[player].power)
      .filter(([domain, amount]) => amount > (previousPower.get(domain) ?? 0))
      .map(([domain]) => domain);
    const pool = (position: GameState) =>
      kind === "energy"
        ? position.players[player].energy
        : Object.entries(position.players[player].power).reduce(
            (sum, [domain, amount]) => sum + (powerDomains.includes(domain) ? amount : 0),
            0,
          );
    let remaining = pool(first.after);
    const prefix: NonNullable<ExpertDecision["paymentPlan"]> = [];
    for (const step of selected.path) {
      if (
        step.player !== player ||
        step.before.turn !== state.turn ||
        ["pass", "endTurn"].includes(step.action.type)
      )
        break;
      prefix.push({ state: step.before, action: step.action });
      if (step !== first) remaining += pool(step.after) - pool(step.before);
      if (remaining <= 0) {
        // A prefix can spend its first rune while recycling another domain
        // that the selected play never uses. Every newly generated Power
        // domain must be consumed before retaining this payment plan.
        if (
          Object.entries(step.after.players[player].power).some(
            ([domain, amount]) => amount > (previousPower.get(domain) ?? 0),
          )
        )
          return;
        return prefix;
      }
    }
  };
  const fundedPlans = checked.filter(
    (node) => !node.resourceNeed || (node.resourceNeed.remaining <= 0 && paymentPrefix(node)),
  );
  // Select a resource action only with a searched payment that uses it. A pool
  // cleared by passing or ending the turn is not payment evidence. Nor is a
  // distant payment after yielding priority: that prefix cannot be retained.
  if (options.reviewSafety) {
    if (fundedPlans.length) checked.splice(0, checked.length, ...fundedPlans);
    // A narrow beam can contain only resource roots at an optional prompt.
    // Preserve a legal decision instead of falling back to unfunded resources.
    else if (nonResourceFallback) checked.splice(0, checked.length, nonResourceFallback);
    // A budget-limited projection can retain an earlier score as a legal
    // fallback. It is not evidence that its unfinished response or conquest
    // is better than a fully evaluated, funded alternative.
    const completed = checked.filter((node) => !node.projectionIncomplete);
    if (completed.length) checked.splice(0, checked.length, ...completed);
  }
  if (enemyAmbush) {
    const allowance = Math.floor((maxNodes - nodes) / checked.length);
    for (const node of checked) {
      const limit = nodes + allowance;
      const reply = reviewAmbushReply(
        node.evaluationState,
        player,
        (position, seat, action) => {
          if (nodes >= limit) return null;
          nodes++;
          if (seat !== player) opponentNodes++;
          return applyAction(position, seat, action);
        },
        estimate,
      );
      if (reply) node.score += estimate(reply) - estimate(node.evaluationState);
    }
  }
  checked.sort(
    (a, b) =>
      b.score - a.score ||
      (options.reviewSafety
        ? (rootOrder.get(JSON.stringify(a.first)) ?? width) -
          (rootOrder.get(JSON.stringify(b.first)) ?? width)
        : 0),
  );
  if (options.reviewSafety && checked[0]) {
    // A retained payment prefix commits its play without searching again.
    // Check the resulting attack before choosing the first payment command.
    const attackStep = (node: Node) => {
      const prefix = paymentPrefix(node);
      return prefix?.at(-1) ?? { state, action: node.first };
    };
    const { state: attackState, action } = attackStep(checked[0]);
    // Identical copies in hand are the same paid attack. Otherwise rejecting
    // one copy only promotes the next copy into the same losing response.
    const attackKey = (step: { state: GameState; action: Action }) => {
      if (step.action.type !== "play") return step.action;
      const card = step.state.cards[step.action.card];
      return [
        {
          ...step.action,
          card: { ...card, id: undefined },
          targets: step.action.targets ?? [],
          destinations: step.action.destinations ?? [],
          costs: step.action.costs ?? [],
          payAdditional: step.action.payAdditional ?? false,
          accelerate: step.action.accelerate ?? false,
        },
        step.state.battlefields,
        board(step.state, player).filter((unit) => definition(unit).kind !== "rune"),
        board(step.state, other(player)),
        step.state.players[player].energy,
        step.state.players[player].power,
      ];
    };
    const replyProbe = (next: GameState, seat: PlayerId, command: Action) => {
      if (nodes >= maxNodes) return null;
      nodes++;
      if (seat !== player) opponentNodes++;
      return applyAction(next, seat, command);
    };
    const replied = reviewExposedAttack(attackState, player, action, replyProbe, estimate);
    const boundary = replied && reviewTurnBoundary(replied, player, replyProbe, true);
    if (boundary) {
      const score = estimate(boundary);
      const key = attackKey({ state: attackState, action });
      for (const node of checked)
        if (sameSerializedState(attackKey(attackStep(node)), key))
          node.score = Math.min(node.score, score);
      checked.sort((a, b) => b.score - a.score);
    }
  }
  const selected = checked[0];
  let paymentPlan = options.reviewSafety ? paymentPrefix(selected) : undefined;
  let selectedAction = selected.first;
  // Preserve the funded removal while checking the battlefield our completed
  // play would expose. No opponent proposal or intermediate search score changes.
  const step = paymentPlan?.at(-1) ?? { state, action: selectedAction };
  if (
    options.reviewSafety &&
    step.action.type === "play" &&
    step.state.cards[step.action.card]?.cardId === "ogn-043-298" &&
    hasVexLegend(step.state, player)
  ) {
    const limit = Math.min(maxNodes, nodes + 36);
    const cast = attempt(step.state, player, step.action, limit);
    if (
      cast?.ok &&
      charmExposesHolder(
        step.state,
        cast.state,
        player,
        step.action,
        (position) => {
          const result = attempt(position, position.priority, { type: "pass" }, limit);
          return result?.ok ? result.state : undefined;
        },
        (position, seat, spell) => fund(position, seat, spell, limit)?.state,
      ) &&
      nodes < limit
    ) {
      const safe = { ...step.action, destinations: [base(other(player))] };
      if (attempt(step.state, player, safe, limit)?.ok) {
        if (paymentPlan)
          paymentPlan = [...paymentPlan.slice(0, -1), { state: step.state, action: safe }];
        if (step.state === state) selectedAction = safe;
      }
    }
  }
  return {
    ...(paymentPlan ? { paymentPlan } : {}),
    action: selectedAction,
    score: checked[0].score,
    nodes,
    opponentNodes,
    depth: reachedDepth,
    exhausted: nodes >= maxNodes,
    informationPolicy: "oracle",
  };
}

/** JSON transport omits undefined properties and can change insertion order
 * when a later native action fills them. Compare values, not serialized key
 * order, while retaining every defined state and event field. */
function sameSerializedState(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object")
    return false;
  if (Array.isArray(left) || Array.isArray(right))
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameSerializedState(value, right[index]))
    );
  const entries = Object.entries(left).filter(([, value]) => value !== undefined);
  const values = new Map(Object.entries(right).filter(([, value]) => value !== undefined));
  return (
    entries.length === values.size &&
    entries.every(([key, value]) => values.has(key) && sameSerializedState(value, values.get(key)))
  );
}

/** Keep a searched payment and immediate entry choices while the authoritative
 * position matches. Opponent actions and other deviations invalidate it. */
export function createRiftboundExpert(options: ExpertOptions = {}) {
  let pending: { state: GameState; action: Action; score: number }[] = [];
  let previousDevelopment = false;
  return (state: GameState): ExpertDecision => {
    const developing = useEquipmentDevelopment(state, options);
    if (developing !== previousDevelopment) pending = [];
    previousDevelopment = developing;
    const next = pending[0];
    if (next && sameSerializedState(state, next.state)) {
      pending.shift();
      const result = applyAction(state, actor(state), next.action);
      if (result.ok)
        return {
          action: next.action,
          ...(developing ? { effectiveLimits: equipmentDevelopmentLimits(options) } : {}),
          score: next.score,
          nodes: 1,
          opponentNodes: 0,
          depth: 0,
          exhausted: false,
          informationPolicy: "oracle",
          continuation: true,
        };
    }
    pending = [];
    const { paymentPlan, ...decision } = decideInProfile(state, options, developing);
    const paidIndex = paymentPlan?.findIndex((step) => step.action.type !== "rune") ?? -1;
    const paid = paymentPlan?.[paidIndex]?.action;
    const grouped =
      options.groupPayments && paidIndex > 0 && (paid?.type === "play" || paid?.type === "activate")
        ? paymentPlan?.slice(0, paidIndex + 1).map((step) => step.action)
        : undefined;
    pending =
      paymentPlan?.slice(grouped?.length ?? 1).map((step) => ({
        state: step.state,
        action: step.action,
        score: decision.score,
      })) ?? [];
    return grouped ? { ...decision, actions: grouped } : decision;
  };
}
