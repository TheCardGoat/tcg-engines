/**
 * Single source of truth for every move id the engine ships. Tuple form so the
 * literal union type {@link MoveId} is derived from it, enabling exhaustive
 * switches in downstream code (e.g. the AI harness).
 */
export const MOVE_IDS = [
  "setCombatPriority",
  "playCard",
  "sellCard",
  "callLegend",
  "attackUnit",
  "attackRival",
  "useBlocker",
  "goSolo",
  "passPhase",
  "concede",
  "mulligan",
  "keepHand",
  "gainGig",
  "resolveAttack",
  "resolveCardToPlay",
  "resolveCardToMove",
  "activateAbility",
  "resolveScry",
  "resolveRevealDestination",
  "resolveDiscardFromHand",
  "resolveAdjustGig",
  "resolveStealGigs",
  "resolvePreventGigSteal",
  "resolveTrigger",
  "resolveEffectTarget",
  "resolveCardTypeChoice",
  "resolveChooseEffect",
  "resolveRedirectDefeat",
  "resolveSacrificialGear",
  "resolveFirstPlayer",
  "cancelPendingResolution",
] as const;

export type MoveId = (typeof MOVE_IDS)[number];
