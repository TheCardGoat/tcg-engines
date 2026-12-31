import type { AcColor, AcResourceCost } from "@tcg/alpha-clash-types";
import { loseContenderHealth } from "./effects.ts";
import { activeStaticAbilities, getDefinition, isInPlayZone } from "./state.ts";
import type { AcResourcePayment, MatchState, PlayerId, RuntimeCard } from "./types.ts";

// The value of X is independent of the colored payment (107.3j,
// 202.1c). Keep X on the Standby item even when the pips cost more.
export function declaredResourceCost(cost: AcResourceCost, xValue: number): AcResourceCost {
  if (!cost.x) return cost;
  const colored = Object.values(cost.pips ?? {}).reduce((sum, n) => sum + n, 0);
  return { total: Math.max(cost.total + xValue, colored), pips: cost.pips };
}

interface ResourcePayment {
  readonly engaged: RuntimeCard[];
  readonly colors: readonly AcColor[];
}

function readyResources(state: MatchState, playerId: PlayerId): RuntimeCard[] {
  return Object.values(state.cards).filter(
    (card) => card.controller === playerId && card.zone === "resource" && card.ready,
  );
}

/** Empty means colorless; face-down resources never produce printed colors (106.1b). */
export function resourceColors(state: MatchState, card: RuntimeCard): readonly AcColor[] {
  return card.faceDown ? [] : getDefinition(state, card.instanceId).colors;
}

/**
 * Assign the cost's colored pips to ready resources via backtracking, so
 * multicolor resources are preserved for the pip colors only they can cover
 * (a greedy first-fit pass can reject a legal payment).
 */
function assignPips(
  state: MatchState,
  pipColors: readonly AcColor[],
  available: readonly RuntimeCard[],
  used: Set<string>,
  index: number,
  substituteColors: readonly AcColor[],
): RuntimeCard[] | null {
  if (index === pipColors.length) return [];
  for (const card of available) {
    if (used.has(card.instanceId)) continue;
    if (
      !resourceColors(state, card).some(
        (color) => color === pipColors[index] || substituteColors.includes(color),
      )
    )
      continue;
    used.add(card.instanceId);
    const rest = assignPips(state, pipColors, available, used, index + 1, substituteColors);
    if (rest) return [card, ...rest];
    used.delete(card.instanceId);
  }
  return null;
}

/**
 * Plan a legal payment for `cost` without mutating state (rule 115.2 - a cost
 * must be payable in full). Colored pips are satisfied first (rule 202);
 * remaining generic resources come from any ready resource.
 */
/**
 * A payment uses at most one resource per generated color. Keep one valid
 * assignment per set of colors while scanning resources. Reusing an earlier
 * resource in the same assignment is impossible and there are at most 32 sets.
 */
function distinctPayment(
  state: MatchState,
  available: readonly RuntimeCard[],
  cost: AcResourceCost,
): ResourcePayment | string {
  const plans = new Map<string, ResourcePayment>([["", { engaged: [], colors: [] }]]);
  for (const card of available) {
    // Only plans from earlier resources can use this resource.
    const prior = Array.from(plans.values());
    for (const plan of prior) {
      if (plan.colors.length >= cost.total) continue;
      for (const color of resourceColors(state, card)) {
        if (plan.colors.includes(color)) continue;
        const colors = [...plan.colors, color];
        const key = colors.slice().sort().join(",");
        if (!plans.has(key)) plans.set(key, { colors, engaged: [...plan.engaged, card] });
      }
    }
  }
  for (const plan of plans.values()) {
    if (plan.colors.length !== cost.total) continue;
    if (
      Object.entries(cost.pips ?? {}).every(
        ([color, n]) => plan.colors.filter((c) => c === color).length >= n,
      )
    )
      return plan;
  }
  return "Use at most one resource of each color.";
}

function planPayment(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  substituteColors: readonly AcColor[] = [],
  excludedId?: string,
): ResourcePayment | string {
  const available = readyResources(state, playerId).filter(
    (card) => card.instanceId !== excludedId,
  );
  if (cost.distinctColors) return distinctPayment(state, available, cost);
  const used = new Set<string>();

  const pipColors: AcColor[] = [];
  for (const [color, count] of Object.entries(cost.pips ?? {}) as [AcColor, number][]) {
    for (let i = 0; i < count; i += 1) pipColors.push(color);
  }
  // Solve the scarcest colors first so backtracking prunes quickly.
  const ordered = [...pipColors].sort(
    (a, b) =>
      available.filter((card) =>
        resourceColors(state, card).some(
          (color) => color === a || substituteColors.includes(color),
        ),
      ).length -
      available.filter((card) =>
        resourceColors(state, card).some(
          (color) => color === b || substituteColors.includes(color),
        ),
      ).length,
  );
  const pipEngaged = assignPips(state, ordered, available, used, 0, substituteColors);
  if (!pipEngaged) {
    const missing = ordered.find(
      (color) => !available.some((card) => resourceColors(state, card).includes(color)),
    );
    return missing
      ? `Not enough ready ${missing} resources to pay.`
      : "Not enough ready resources of the required colors to pay.";
  }

  const colors: AcColor[] = pipEngaged.flatMap((card, index) => {
    const availableColors = resourceColors(state, card);
    const color = availableColors.includes(ordered[index])
      ? ordered[index]
      : availableColors.find((color) => substituteColors.includes(color));
    return color === undefined ? [] : [color];
  });
  const engaged = [...pipEngaged];
  const generic = cost.total - engaged.length;
  if (generic < 0) {
    return `Specific resource cost exceeds the total cost.`;
  }
  for (let i = 0; i < generic; i += 1) {
    const match = available.find((card) => !used.has(card.instanceId));
    if (!match) return `Not enough ready resources to pay ${cost.total}.`;
    used.add(match.instanceId);
    engaged.push(match);
    const color = resourceColors(state, match)[0];
    if (color !== undefined) colors.push(color);
  }
  return { engaged, colors };
}

function selectedPayment(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection: readonly AcResourcePayment[],
): ResourcePayment | string {
  if (selection.length !== cost.total)
    return "Declare exactly one resource for each resource in the final cost.";
  const engaged: RuntimeCard[] = [];
  const colors: AcColor[] = [];
  const used = new Set<string>();
  for (const entry of selection) {
    const card = state.cards[entry.cardId];
    if (
      !card ||
      card.zone !== "resource" ||
      card.controller !== playerId ||
      !card.ready ||
      used.has(entry.cardId)
    )
      return "Declare distinct ready resources you control.";
    const availableColors = resourceColors(state, card);
    if (
      entry.color === "colorless"
        ? availableColors.length !== 0
        : !availableColors.includes(entry.color)
    )
      return "A resource cannot generate the declared color.";
    used.add(entry.cardId);
    engaged.push(card);
    if (entry.color !== "colorless") colors.push(entry.color);
  }
  if (
    cost.distinctColors &&
    (colors.length !== cost.total || new Set(colors).size !== colors.length)
  )
    return "Use at most one resource of each color.";
  for (const color of ["white", "blue", "black", "red", "green"] as const)
    if (colors.filter((paid) => paid === color).length < (cost.pips?.[color] ?? 0))
      return "The declared payment does not cover the specific resource cost.";
  return { engaged, colors };
}

/** AC7-174 FAC. Conversion occurs after reductions. Generated colors
 * are always those of the resources, including colorless face-down cards. */
export function resourceCostForPayment(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
): AcResourceCost & { readonly healthLoss?: number } {
  const pips = Object.values(cost.pips ?? {}).reduce((sum, n) => sum + n, 0);
  if (!pips) return cost;
  const contender = state.cards[state.players[playerId]?.contenderId];
  if (
    !contender ||
    !getDefinition(state, contender.instanceId).abilities?.some(
      (a) => a.kind === "static" && a.paySpecificAsColorless,
    )
  )
    return cost;
  if (
    !activeStaticAbilities(state).some(
      (view) =>
        view.source.instanceId === contender.instanceId && view.ability.paySpecificAsColorless,
    )
  )
    return cost;
  return { ...cost, pips: undefined, healthLoss: pips };
}

function preparePayment(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection?: readonly AcResourcePayment[],
  excludedId?: string,
  substituteColors: readonly AcColor[] = [],
): (ResourcePayment & { readonly healthLoss: number }) | string {
  const price = resourceCostForPayment(state, playerId, cost);
  const healthLoss = price.healthLoss ?? 0;
  if (healthLoss > 0 && state.players[playerId].health < healthLoss)
    return "Not enough health to convert the specific cost.";
  const plan =
    selection === undefined
      ? planPayment(state, playerId, price, substituteColors, excludedId)
      : selectedPayment(state, playerId, price, selection);
  return typeof plan === "string" ? plan : { ...plan, healthLoss };
}

function commitPayment(
  state: MatchState,
  playerId: PlayerId,
  plan: ResourcePayment & { readonly healthLoss: number },
) {
  for (const card of plan.engaged) card.ready = false;
  if (plan.healthLoss)
    loseContenderHealth(state, playerId, plan.healthLoss, state.players[playerId].contenderId);
}

/** Validate an explicit payment without engaging resources. */
export function validateResourcePayment(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection: readonly AcResourcePayment[],
): string | null {
  const plan = preparePayment(state, playerId, cost, selection);
  return typeof plan === "string" ? plan : null;
}

/** Validate the full proposal before engagement and retain colors actually generated. */
export function payCostWithColors(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection?: readonly AcResourcePayment[],
  excludedId?: string,
): { readonly colors: readonly AcColor[]; readonly ids: readonly string[] } | string {
  if (excludedId && selection?.some((c) => c.cardId === excludedId))
    return "A resource cannot pay for itself.";
  const plan = preparePayment(state, playerId, cost, selection, excludedId);
  if (typeof plan === "string") return plan;
  commitPayment(state, playerId, plan);
  return { colors: plan.colors, ids: plan.engaged.map((card) => card.instanceId) };
}

export function canPayCost(state: MatchState, playerId: PlayerId, cost: AcResourceCost): boolean {
  return typeof preparePayment(state, playerId, cost) !== "string";
}

/**
 * Engage ready resources to pay `cost`. Returns an error message on failure;
 * state is only mutated when the whole cost is payable (rule 710.1).
 */
export function payCost(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
): string | null {
  const result = payCostWithColors(state, playerId, cost);
  return typeof result === "string" ? result : null;
}

/** Rule 410.3 - activating the Portal costs two resources of any color. */
export const PORTAL_ACTIVATION_COST: AcResourceCost = { total: 2 };

/** Rule 305.6a - attach costs are activated-effect payments of color pips. */
function attachPaymentPlan(
  state: MatchState,
  playerId: PlayerId,
  attachCost: Readonly<Partial<Record<AcColor, number>>>,
): ReturnType<typeof preparePayment> {
  const substitutes = activeStaticAbilities(state).flatMap((view) =>
    view.source.controller === playerId && view.ability.attachPaymentColor
      ? [view.ability.attachPaymentColor]
      : [],
  );
  return preparePayment(
    state,
    playerId,
    {
      total: Object.values(attachCost).reduce((a, b) => a + b, 0),
      pips: attachCost,
    },
    undefined,
    undefined,
    substitutes,
  );
}

export function canPayAttachCost(
  state: MatchState,
  playerId: PlayerId,
  attachCost: Readonly<Partial<Record<AcColor, number>>>,
): boolean {
  return typeof attachPaymentPlan(state, playerId, attachCost) !== "string";
}

export function payAttachCost(
  state: MatchState,
  playerId: PlayerId,
  attachCost: Readonly<Partial<Record<AcColor, number>>>,
): string | null {
  const plan = attachPaymentPlan(state, playerId, attachCost);
  if (typeof plan === "string") return plan;
  commitPayment(state, playerId, plan);
  return null;
}

export function isInPlay(card: RuntimeCard): boolean {
  return isInPlayZone(card) || card.zone === "standby";
}

/** 380.80g. The first Action needs a color. The second can pay any
 * resources but the colors it actually produces still count this turn. */
export function payActivationResources(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection?: readonly AcResourcePayment[],
  history?: { readonly group: string; readonly unusedOnly?: true },
): string | null {
  const paid = history ? (state.activationColorsThisTurn?.[playerId][history.group] ?? []) : [];
  let chosen = selection;
  if (history?.unusedOnly) {
    if (chosen === undefined) {
      chosen = readyResources(state, playerId)
        .flatMap((card) => {
          const color = resourceColors(state, card).find((c) => !paid.includes(c));
          return color ? [{ cardId: card.instanceId, color }] : [];
        })
        .slice(0, cost.total);
    }
    if (
      chosen.length !== cost.total ||
      chosen.some((s) => s.color === "colorless" || paid.includes(s.color))
    )
      return "Choose a color not used for this Action group this turn.";
  }
  const result = payCostWithColors(state, playerId, cost, chosen);
  if (typeof result === "string") return result;
  if (history) {
    const groups = (state.activationColorsThisTurn ??= { "player-one": {}, "player-two": {} });
    groups[playerId][history.group] = [...new Set([...paid, ...result.colors])];
  }
  return null;
}

/** Graft has its own cost. A fixed reduction affects matching pips.
 * Optional reductions choose which pip to remove, and can be declined
 * by tendering a full legal payment. Only a successful plan spends. */
export function payGraftResources(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  selection?: readonly AcResourcePayment[],
  declineTemper = false,
): string | { temper: boolean } {
  const modifiers = activeStaticAbilities(state)
    .filter((view) => view.source.controller === playerId)
    .map((view) => view.ability);
  const flexible = modifiers.some((a) => a.graftAnyColor);
  let firstAndTemper = false;
  const generic = Math.max(
    0,
    cost.total - Object.values(cost.pips ?? {}).reduce((sum, n) => sum + n, 0),
  );
  const pips = { ...cost.pips };
  let optional = 0;
  for (const { graftReduction: reduce } of modifiers) {
    if (!reduce) continue;
    if (reduce.firstAndTemper) {
      if (!declineTemper && !state.graftActivationsThisTurn?.[playerId]) firstAndTemper = true;
      continue;
    }
    if (reduce.color === "any") optional += reduce.amount;
    else pips[reduce.color] = Math.max(0, (pips[reduce.color] ?? 0) - reduce.amount);
  }
  const colors = (["red", "blue", "green", "white", "black"] as const).flatMap((color) =>
    Array<AcColor>(pips[color] ?? 0).fill(color),
  );
  for (
    let waived = Math.min(optional + Number(firstAndTemper), colors.length);
    waived >= 0;
    waived--
  ) {
    // Each Graft printed so far costs at most two colored resources.
    for (let start = 0; start < Math.max(1, colors.length); start++) {
      const requirements: Partial<Record<AcColor, number>> = {};
      for (const color of [...colors.slice(start), ...colors.slice(0, start)].slice(waived)) {
        requirements[color] = (requirements[color] ?? 0) + 1;
      }
      const error = payActivationResources(
        state,
        playerId,
        { total: generic + colors.length - waived, pips: flexible ? undefined : requirements },
        selection,
      );
      if (!error) return { temper: firstAndTemper && waived > 0 };
    }
  }
  return "That Graft cost cannot be paid.";
}
