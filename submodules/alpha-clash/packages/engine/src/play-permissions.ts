import type { AcColor, AcResourceCost } from "@tcg/alpha-clash-types";
import type { MatchState, PlayerId } from "./types.ts";
import { activeStaticAbilities, canEnterResource, oncePerTurnObjectKey } from "./state.ts";

type PlayPermission = MatchState["playPermissions"][number];

/** CR Appendix C, Genesis. A replacement resource cannot pay this cost. Check
 * Bound after the proposal leaves its row. An empty hand is specifically legal. */
function resourcePermission(
  state: MatchState,
  cardId: string,
  playerId: PlayerId,
): PlayPermission | undefined {
  const card = state.cards[cardId];
  if (card.controller !== playerId || card.faceDown || !card.ready) return;
  for (const { source, ability, abilityIndex } of activeStaticAbilities(state)) {
    if (source.controller !== playerId || !ability.playReadyResource) continue;
    const key = oncePerTurnObjectKey(source, abilityIndex);
    if (state.oncePerTurnUsed[key]) continue;
    const hand = Object.values(state.cards).filter(
      (c) => c.zone === "hand" && c.controller === playerId,
    );
    if (hand.length && !hand.some((c) => canEnterResource(state, c.instanceId, playerId, cardId)))
      continue;
    return {
      cardId,
      objectVersion: card.objectVersion ?? 0,
      playerId,
      fromZone: "resource",
      turn: state.turnNumber,
      anyColor: false,
      banishOnLeave: false,
      resourceUse: { sourceId: source.instanceId, key },
    };
  }
  return undefined;
}

export function readyResourcePermissions(state: MatchState, playerId: PlayerId): PlayPermission[] {
  if (
    !activeStaticAbilities(state).some(
      (view) => view.source.controller === playerId && view.ability.playReadyResource,
    )
  )
    return [];
  return Object.values(state.cards).flatMap((card) =>
    card.zone === "resource" ? (resourcePermission(state, card.instanceId, playerId) ?? []) : [],
  );
}

/** A permission follows only the selected object in its original zone until expiry. */
export function playPermission(state: MatchState, cardId: string, playerId: PlayerId) {
  const card = state.cards[cardId];
  if (card?.zone === "resource") return resourcePermission(state, cardId, playerId);
  return card
    ? state.playPermissions.find(
        (permission) =>
          permission.cardId === cardId &&
          card.zone === (permission.fromZone ?? "oblivion") &&
          permission.playerId === playerId &&
          (permission.untilNextTurn || permission.turn === state.turnNumber) &&
          permission.objectVersion === (card.objectVersion ?? 0),
      )
    : undefined;
}
/** Discounts still refer to printed colors before the payment substitution (115.8d). */
export function permittedPaymentCost(
  state: MatchState,
  cardId: string,
  playerId: PlayerId,
  cost: AcResourceCost,
): AcResourceCost {
  const permission = playPermission(state, cardId, playerId);
  if (permission?.reducePips?.length) {
    const pips = { ...cost.pips };
    let total = cost.total;
    for (const color of permission.reducePips) {
      const pip = pips[color] ?? 0;
      if (pip > 0) {
        pips[color] = pip - 1;
        total = Math.max(0, total - 1);
      }
    }
    cost = { ...cost, total, pips };
  }
  if (!permission?.anyColor) return cost;
  return {
    total: Math.max(
      cost.total,
      Object.values(cost.pips ?? {}).reduce((sum, pip) => sum + pip, 0),
    ),
  };
}

/** 115.7/601.1f: the effect's extra resources precede increases and reductions. */
export function permittedBaseCost(
  state: MatchState,
  cardId: string,
  playerId: PlayerId,
  cost: AcResourceCost,
): AcResourceCost {
  const permission = playPermission(state, cardId, playerId);
  if (permission?.free) return { total: 0 };
  const extra = permission?.additionalResourceCost;
  if (!extra) return cost;
  const pips = { ...cost.pips };
  for (const color of ["white", "blue", "black", "red", "green"] as const)
    if (extra.pips?.[color]) pips[color] = (pips[color] ?? 0) + extra.pips[color];
  return { ...cost, total: cost.total + extra.total, pips };
}

/** 115.8d. Only the remaining specific cost can change color. The total is fixed. */
export function substitutedCost(
  state: MatchState,
  playerId: PlayerId,
  cost: AcResourceCost,
  colors: readonly AcColor[] | undefined,
): AcResourceCost | string {
  if (!colors?.length) return cost;
  const grant = state.nextClashPipSubstitution?.[playerId];
  if (!grant) return "No pip substitution is available.";
  const pips = { ...cost.pips };
  for (const color of colors) {
    if (color === grant.color || !((pips[color] ?? 0) > 0))
      return "Choose an outstanding specific resource cost of another color.";
    const remaining = (pips[color] ?? 0) - 1;
    if (remaining) pips[color] = remaining;
    else delete pips[color];
    pips[grant.color] = (pips[grant.color] ?? 0) + 1;
  }
  return { ...cost, pips };
}
