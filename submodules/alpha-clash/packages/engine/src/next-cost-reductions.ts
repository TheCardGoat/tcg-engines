import type { AcCardDefinition, AcResourceCost } from "@tcg/alpha-clash-types";
import { matchesSubtypes } from "./state.ts";
import { matchesCharacterName } from "./character-names.ts";
import type { MatchState, PlayerId } from "./types.ts";
type Reduction = MatchState["nextReduction"][PlayerId][number];
export function matchesNextReduction(
  pending: Reduction,
  definition: AcCardDefinition,
  scope: "play" | "trapActivation",
): boolean {
  return (
    (pending.scope ?? "play") === scope &&
    (!pending.cardAlternatives ||
      pending.cardAlternatives.some(
        (selector) =>
          (!selector.cardTypes || selector.cardTypes.includes(definition.cardType)) &&
          (!selector.characterName || matchesCharacterName(definition, selector.characterName)) &&
          (!selector.subtypes || matchesSubtypes(definition, selector.subtypes)),
      )) &&
    (!pending.cardTypes || pending.cardTypes.includes(definition.cardType)) &&
    (!pending.actionSubtypes ||
      (definition.cardType === "action" && pending.actionSubtypes.includes(definition.subtype))) &&
    (!pending.nameIncludes || definition.name.includes(pending.nameIncludes)) &&
    (!pending.planets ||
      pending.planets.some((planet) => planet.toLowerCase() === definition.planet?.toLowerCase()))
  );
}
export function applyNextReductions(
  cost: AcResourceCost,
  reductions: readonly Reduction[],
): AcResourceCost {
  let total = cost.total;
  const pips = { ...cost.pips };
  for (const reduction of reductions) {
    const amount = reduction.color
      ? Math.min(pips[reduction.color] ?? 0, reduction.amount)
      : reduction.amount;
    if (reduction.color) pips[reduction.color] = Math.max(0, (pips[reduction.color] ?? 0) - amount);
    total = Math.max(0, total - amount);
  }
  return { ...cost, total, pips };
}

/** A zero alternative replaces base cost only. Ordinary reductions still apply to increases. */
export function offersZeroCost(
  state: MatchState,
  playerId: PlayerId,
  definition: AcCardDefinition,
): boolean {
  return state.nextReduction[playerId].some(
    (p) => p.playAtZero && matchesNextReduction(p, definition, "play"),
  );
}
