import { beginExecution, endExecution, ExecutionPaused } from "./execution.ts";
import { IllegalAction } from "./legality.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { triggeredAbilities } from "./abilities.ts";
import type { CardInstance, DamageAttributions, GameState, Location, PlayerId } from "./types.ts";
import {
  base,
  board,
  combatDamageContribution,
  canBeKilled,
  damageImmune,
  damageRanks,
  effectiveMight,
  definition,
  lethalDamage,
  nativeDeathReplacementApplies,
  other,
  rulesTextInstances,
  units,
} from "./queries.ts";
import {
  cleanup,
  clearDamage,
  emit,
  emitDamage,
  expireCreatedCard,
  event,
  markDamage,
  replaceDamage,
  requireLegal,
  score,
  setLocation,
  sourceOf,
} from "./runtime.ts";

export function startShowdown(state: GameState, location: Location, attacker: PlayerId): void {
  const combat = units(state, other(attacker), location).length > 0;
  // A later move, death or summon does not change who began united.
  const united = [attacker, other(attacker)].filter(
    (player) => units(state, player, location).length >= 2,
  );
  state.showdown = {
    ...(united.length && { united }),
    location,
    attacker,
    defender: other(attacker),
    focus: attacker,
    passes: 0,
    combat,
    combatRoles: {},
    assignments: {},
  };
  state.priority = attacker;
  event(state, { type: "showdown", player: attacker, location });
  emit(state, "showdown", attacker, undefined, location);
  cleanup(state);
}
/** Staged conflicts wait until an open state; the turn player orders simultaneous ones. */
export function stageShowdowns(state: GameState): boolean {
  if (state.showdown) {
    const showdown = state.showdown;
    if (
      !showdown.combat &&
      units(state, showdown.attacker, showdown.location).length &&
      units(state, showdown.defender, showdown.location).length
    ) {
      showdown.combat = true;
      showdown.passes = 0;
      cleanup(state);
      return true;
    }
    return false;
  }
  let fields = state.battlefields.filter((field) => field.contested);
  const nonCombat = fields.filter(
    (field) => !units(state, other(field.contested!), field.id).length,
  );
  if (nonCombat.length) fields = nonCombat;
  if (!fields.length) return false;
  if (fields.length === 1) startShowdown(state, fields[0].id, fields[0].contested!);
  else
    state.prompt = {
      type: "showdown",
      player: state.turnPlayer,
      locations: fields.map((field) => field.id),
    };
  return true;
}
export function finishShowdown(state: GameState, damageSources?: DamageAttributions): void {
  const showdown = state.showdown!;
  cleanup(state, damageSources, showdown.combat);
  if (showdown.combat) {
    // Core 468.1 / 740.3: a tie is determined after lethal cleanup, before recalls.
    for (const card of units(state)) clearDamage(card);
    if (units(state, showdown.defender, showdown.location).length) {
      const attackers = units(state, showdown.attacker, showdown.location);
      const recallAll =
        attackers.length > 0 &&
        board(state, showdown.attacker).some(
          (card) => definition(card).behavior?.passive === "recallAllOnAttackTie",
        );
      if (attackers.length) showdown.recalledAttackers = true;
      for (const card of recallAll ? units(state, undefined, showdown.location) : attackers) {
        setLocation(state, card, base(card.controller));
        event(state, {
          type: "recalled",
          card: card.id,
          player: card.controller,
          location: card.location,
        });
      }
    }
  }
  state.tasks.unshift(showdown.combat ? "combatResult" : "combatControl");
}
/** Resolve damage/death triggers before determining a result, and win triggers before control. */
export function determineCombatResult(state: GameState): void {
  const showdown = state.showdown!;
  const attacker = units(state, showdown.attacker, showdown.location).length > 0;
  const defender = units(state, showdown.defender, showdown.location).length > 0;
  showdown.restartCombat = attacker && defender;
  const winner =
    !showdown.recalledAttackers && attacker !== defender
      ? attacker
        ? showdown.attacker
        : showdown.defender
      : undefined;
  event(state, { type: "combatResult", player: winner, location: showdown.location });
  if (winner) emit(state, "winCombat", winner, undefined, showdown.location);
  state.tasks.unshift("combatControl");
}
export function establishControl(state: GameState): void {
  const showdown = state.showdown!;
  if (
    showdown.restartCombat ||
    (units(state, showdown.attacker, showdown.location).length > 0 &&
      units(state, showdown.defender, showdown.location).length > 0)
  ) {
    state.tasks.unshift("combatEnd");
    return;
  }
  const remaining = units(state, undefined, showdown.location);
  const controller = remaining[0]?.controller;
  const field = state.battlefields.find((field) => field.id === showdown.location)!;
  const oldController = field.controller;
  showdown.conqueredFromUncontrolled = oldController === undefined;
  field.controller = controller;
  field.contested = undefined;
  // Conquer triggers resolve before combat ends and combat-duration effects expire (468.5–468.7).
  state.tasks.unshift("combatEnd");
  state.priority = state.turnPlayer;
  if (controller && controller !== oldController) score(state, controller, field.id, "conquer");
  cleanup(state);
}
export function damagePrompt(state: GameState, player: PlayerId): void {
  const showdown = state.showdown!;
  state.prompt = {
    type: "damage",
    player,
    targets: units(state, other(player), showdown.location).map((card) => card.id),
    amount: units(state, player, showdown.location).reduce(
      (sum, card) => sum + combatDamageContribution(state, card),
      0,
    ),
  };
}
export interface CombatDamageEntry {
  id: string;
  input: number;
  damage: number;
  lethal: boolean;
  /** Death replacement choices must not be presented as a certain defeat. */
  defeat?: "yes" | "no" | "uncertain";
}

/** Shared by commit and preview: replacements run once, in the engine. */
function calculateCombatAssignment(state: GameState, player: PlayerId, order: string[]) {
  const prompt = state.prompt;
  requireLegal(
    prompt?.type === "damage" && prompt.player === player,
    "No damage assignment for you",
  );
  requireLegal(
    prompt.targets.every((id) => damageImmune(state, state.cards[id]) || order.includes(id)) &&
      new Set(order).size === order.length &&
      order.every((id) => prompt.targets.includes(id)),
    "Order each opposing unit exactly once; damage-immune units may be omitted",
  );
  let lastRank = 0;
  for (const id of order) {
    if (damageImmune(state, state.cards[id])) continue;
    const rank = damageRanks(state, state.cards[id], player).find((rank) => rank >= lastRank);
    requireLegal(rank !== undefined, "Respect Tank-first and Backline-last damage requirements");
    lastRank = rank;
  }
  let remaining = prompt.amount;
  const assigned: Record<string, number> = {};
  let excess = 0;
  const entries: CombatDamageEntry[] = [];
  const deathChoices = (card: CardInstance) =>
    card.deathReplacements?.length ||
    state.battlefields.some(
      (field) =>
        field.id === card.location &&
        getGameplayCard(field.cardId).behavior?.battlefieldDeathRecall,
    ) ||
    board(state).some((source) =>
      source.attachedTo
        ? source.attachedTo.id === card.id &&
          source.attachedTo.version === card.version &&
          definition(source).behavior?.attachment?.deathReplacement
        : rulesTextInstances(state, source).some(
            ({ behavior, id }) =>
              behavior.deathReplacement &&
              nativeDeathReplacementApplies(state, card, source, behavior.deathReplacement, id),
          ),
    );
  for (let i = 0; i < order.length; i++) {
    const card = state.cards[order[i]];
    const threshold = lethalDamage(state, card, player);
    const lethal = damageImmune(state, card)
      ? Infinity
      : threshold === 1
        ? 1
        : Math.max(1, threshold - card.damage);
    const result = replaceDamage(state, card, remaining, false, player, {
      lethal,
      last: i === order.length - 1,
    });
    entries.push({
      id: card.id,
      input: result.input,
      damage: result.damage,
      lethal: result.damage > 0 && result.damage >= lethal,
      defeat:
        !canBeKilled(state, card) || result.damage <= 0 || result.damage < lethal
          ? "no"
          : deathChoices(card)
            ? "uncertain"
            : "yes",
    });
    assigned[card.id] = result.damage;
    excess += result.excess;
    remaining -= result.input;
  }
  return { assigned, excess, entries, remaining };
}

export type CombatDamagePreview =
  | { status: "ready"; entries: CombatDamageEntry[]; remaining: number }
  | { status: "choice"; player: PlayerId; unit: string }
  | { status: "invalid"; reason: string };

/** Never consumes prevention, emits live events, or resolves combat. */
export function previewCombatDamage(
  state: GameState,
  player: PlayerId,
  order: string[],
): CombatDamagePreview {
  const copy = structuredClone(state);
  beginExecution(copy, [], () => {
    throw new Error("Damage preview cannot pay resources");
  });
  try {
    const { entries, remaining } = calculateCombatAssignment(copy, player, order);
    return { status: "ready", entries, remaining };
  } catch (error) {
    if (error instanceof ExecutionPaused && copy.prompt?.type === "damageReplacement")
      return { status: "choice", player: copy.prompt.player, unit: copy.prompt.unit };
    if (error instanceof IllegalAction) return { status: "invalid", reason: error.message };
    throw error;
  } finally {
    endExecution(copy);
  }
}

/** Cheap legal seed; outcome ranking chooses the final recommendation. */
function economicalCombatDamageOrder(state: GameState, player: PlayerId): string[] {
  const prompt = state.prompt;
  if (prompt?.type !== "damage" || prompt.player !== player) return [];
  const cost = (id: string) => {
    const copy = structuredClone(state);
    const card = copy.cards[id];
    const threshold = lethalDamage(copy, card, player);
    const lethal = threshold === 1 ? 1 : Math.max(1, threshold - card.damage);
    beginExecution(copy, [], () => {
      throw new Error("Damage suggestion cannot pay resources");
    });
    try {
      const result = replaceDamage(copy, card, prompt.amount, false, player, {
        lethal,
        last: false,
      });
      return result.damage >= lethal ? result.input : Infinity;
    } catch (error) {
      if (error instanceof ExecutionPaused) return Infinity;
      throw error;
    } finally {
      endExecution(copy);
    }
  };
  return prompt.targets
    .filter((id) => !damageImmune(state, state.cards[id]))
    .map((id) => ({ id, rank: damageRanks(state, state.cards[id], player)[0], cost: cost(id) }))
    .sort((a, b) => a.rank - b.rank || (a.cost === b.cost ? 0 : a.cost - b.cost))
    .map((entry) => entry.id);
}

/** Prefer the strongest units we can actually defeat, not just the first legal target. */
export function suggestedCombatDamageOrder(state: GameState, player: PlayerId): string[] {
  return combatDamagePlans(state, player).plans[0]?.order ?? [];
}

export function assignDamage(state: GameState, player: PlayerId, order: string[]): void {
  const { assigned, excess } = calculateCombatAssignment(state, player, order);
  state.showdown!.assignments[player] = assigned;
  (state.showdown!.excessDamage ??= {})[player] = excess;
  state.prompt = undefined;
  if (player === state.showdown!.attacker) {
    damagePrompt(state, state.showdown!.defender);
    return;
  }
  const damaged: CardInstance[] = [];
  const damageSources: DamageAttributions = {};
  const damageBatch = state.events.length + 1;
  for (const sourcePlayer of ["p1", "p2"] as const) {
    const assignments = state.showdown!.assignments[sourcePlayer] ?? {};
    for (const [id, amount] of Object.entries(assignments)) {
      if (!amount || damageImmune(state, state.cards[id])) continue;
      markDamage(state.cards[id], amount, sourcePlayer);
      damaged.push(state.cards[id]);
      damageSources[`${id}:${state.cards[id].version}`] = {
        player: sourcePlayer,
        spell: false,
        sources: units(state, sourcePlayer, state.showdown!.location)
          .filter((card) => combatDamageContribution(state, card) > 0)
          .map(sourceOf),
      };
      event(state, { type: "combatDamage", player: sourcePlayer, card: id, amount, damageBatch });
    }
  }
  emitDamage(state, damaged);
  finishShowdown(state, damageSources);
}

export interface CombatDamagePlan {
  order: string[];
  preview: Exclude<CombatDamagePreview, { status: "invalid" }>;
}

/** Bounded legal outcomes for presentation; an incomplete search never proves a forced choice. */
export function combatDamagePlans(state: GameState, player: PlayerId, limit = 256) {
  const initial = economicalCombatDamageOrder(state, player);
  const plans: CombatDamagePlan[] = [];
  const seen = new Set<string>();
  let complete = true;
  const add = (order: string[]) => {
    const key = order.join("|");
    if (seen.has(key)) return;
    seen.add(key);
    const preview = previewCombatDamage(state, player, order);
    if (preview.status !== "invalid") plans.push({ order, preview });
  };
  add(initial);
  const strongest = [...initial].sort(
    (a, b) =>
      damageRanks(state, state.cards[a], player)[0] -
        damageRanks(state, state.cards[b], player)[0] ||
      effectiveMight(state, state.cards[b]) - effectiveMight(state, state.cards[a]),
  );
  add(strongest);
  // Include moves for every unit before exploring the full permutation tree.
  for (const id of initial)
    for (let index = 0; index < initial.length; index++) {
      const order = initial.filter((other) => other !== id);
      order.splice(index, 0, id);
      add(order);
    }
  let visited = 0;
  const visit = (prefix: string[], remaining: string[], rank: number) => {
    if (visited >= limit) {
      complete = false;
      return;
    }
    if (!remaining.length) {
      visited++;
      add(prefix);
      return;
    }
    for (const id of remaining) {
      const nextRank = damageRanks(state, state.cards[id], player).find((value) => value >= rank);
      if (nextRank !== undefined)
        visit(
          [...prefix, id],
          remaining.filter((other) => other !== id),
          nextRank,
        );
      if (!complete) return;
    }
  };
  visit([], strongest, 0);
  const strengths = new Map(initial.map((id) => [id, effectiveMight(state, state.cards[id])]));
  const score = (plan: CombatDamagePlan) => {
    if (plan.preview.status !== "ready") return { kills: [], pressure: -1 };
    return {
      kills: plan.preview.entries
        .filter((entry) => entry.defeat === "yes")
        .map((entry) => strengths.get(entry.id) ?? 0)
        .sort((a, b) => b - a),
      // When defeats tie, place useful damage on the strongest surviving threat.
      pressure: plan.preview.entries
        .filter((entry) => entry.defeat !== "yes")
        .reduce(
          (sum, entry) =>
            sum +
            Math.min(
              entry.damage,
              Math.max(0, (strengths.get(entry.id) ?? 0) - state.cards[entry.id].damage),
            ) *
              (strengths.get(entry.id) ?? 0),
          0,
        ),
    };
  };
  const scores = new Map(plans.map((plan) => [plan, score(plan)]));
  plans.sort((a, b) => {
    const left = scores.get(a)!,
      right = scores.get(b)!;
    for (let index = 0; index < Math.max(left.kills.length, right.kills.length); index++) {
      const difference = (right.kills[index] ?? -1) - (left.kills[index] ?? -1);
      if (difference) return difference;
    }
    return right.pressure - left.pressure;
  });
  const signature = (plan: CombatDamagePlan) =>
    plan.preview.status === "ready"
      ? JSON.stringify(
          [...plan.preview.entries]
            .sort((a, b) => a.id.localeCompare(b.id))
            .map((entry) => [entry.id, entry.input, entry.damage]),
        )
      : undefined;
  const first = plans[0];
  const exact = first && signature(first);
  // Ordinary overkill changes only the receipt. Do not collapse replacements or damage observers.
  const observesDamage =
    state.delayedTriggers?.some((trigger) => trigger.event === "damage") ||
    Object.values(state.cards).some(
      (card) =>
        (card.zone === "board" || card.zone === "trash") &&
        triggeredAbilities(state, card, "damage").some(
          ({ trigger }) => (trigger.activeZone ?? "board") === card.zone,
        ),
    ) ||
    state.battlefields.some((field) =>
      getGameplayCard(field.cardId).behavior?.triggers?.some(
        (trigger) => trigger.event === "damage",
      ),
    );
  const plainClear =
    !observesDamage &&
    plans.length > 0 &&
    plans.every(
      (plan) =>
        plan.preview.status === "ready" &&
        plan.preview.entries.every((entry) => entry.defeat === "yes"),
    ) &&
    initial.every(
      (id) =>
        !state.cards[id].nextDamagePreventions?.length && !state.cards[id].damageDoublings?.length,
    );
  const automatic =
    complete &&
    first?.preview.status === "ready" &&
    (plans.length === 1 ||
      (!observesDamage && plans.every((plan) => signature(plan) === exact)) ||
      plainClear);
  return { plans, complete, automatic, observesDamage };
}

export function endShowdown(state: GameState): void {
  const ending = state.showdown!;
  const location = ending.location;
  const participants = new Set([
    ...(ending.designated?.attack ?? []),
    ...(ending.designated?.defend ?? []),
  ]);
  state.showdown = undefined;
  if (ending.combat) {
    const seen = new Set<string>();
    for (const card of board(state))
      if (participants.has(`${card.id}:${card.version}`))
        emit(state, "combatEnd", card.controller, card, location, { batchSeen: seen });
  }
  for (const card of Object.values(state.cards)) {
    if (ending.combat) expireCreatedCard(state, card, "combat");
    card.combatGranted = {};
    card.modifiers = card.modifiers.filter((modifier) => modifier.duration !== "combat");
  }
  state.priority = state.turnPlayer;
  event(state, { type: "showdownEnded", location });
  cleanup(state);
}
