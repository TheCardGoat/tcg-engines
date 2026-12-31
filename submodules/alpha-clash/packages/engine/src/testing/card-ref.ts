import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import type { RuntimeCard } from "../types.ts";

/** A catalog definition or a live instance. Tests never pass string card ids. */
export type CardRef = AcCardDefinition | RuntimeCard;

export function isRuntimeCard(ref: CardRef): ref is RuntimeCard {
  return "instanceId" in ref && "definitionId" in ref;
}

export function definitionIdOf(ref: CardRef): string {
  return isRuntimeCard(ref) ? ref.definitionId : ref.id;
}
