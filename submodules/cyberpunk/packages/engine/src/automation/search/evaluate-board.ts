import type { FilteredCardView, FilteredMatchView } from "../../view/filter.ts";
import { gigPlanValue } from "../util/gig-plan.ts";
import { evaluateLateGigRace, isLateGigRace } from "./gig-race.ts";
import {
  canAttackRivalThisTurn,
  canAttackThisTurn,
  hasCardRule,
  isReadyBlocker,
} from "../util/attack-readiness.ts";

export interface BoardFeatures {
  gigRace: number;
  streetCred: number;
  fieldMaterial: number;
  readyPower: number;
  blockerCoverage: number;
  attackPressure: number;
  handSize: number;
  availableEddies: number;
  deckSafety: number;
  gigSetup: number;
  /** Cards missing from a sub-6 deck; 0 at 6+. Default weight 0 keeps the
   * shipped evaluation unchanged — the Choombattler-informed variant uses it. */
  deckPanic: number;
}

export interface BoardEvaluationWeights {
  gigRace: number;
  streetCred: number;
  fieldMaterial: number;
  readyPower: number;
  blockerCoverage: number;
  attackPressure: number;
  handSize: number;
  availableEddies: number;
  deckSafety: number;
  gigSetup: number;
  deckPanic: number;
}

export const DEFAULT_BOARD_EVALUATION_WEIGHTS: BoardEvaluationWeights = {
  gigRace: 120,
  streetCred: 1,
  fieldMaterial: 6,
  readyPower: 3,
  blockerCoverage: 18,
  attackPressure: 16,
  handSize: 8,
  availableEddies: 6,
  deckSafety: 2,
  gigSetup: 1,
  deckPanic: 0,
};

/**
 * Board weights informed by the decoded evaluation of the Choombattler Expert
 * worker (see bot-lab reports/choombattler-meta/REASONING.md). Only the
 * feature DIRECTIONS transfer — the constants are rescaled to our delta-based
 * feature units. Relative to the shipped defaults this variant:
 * - taxes hand size (theirs: −16.82 per card; ours was a +8 reward, which
 *   teaches the oracle to hoard instead of deploying),
 * - values attack-ready power ~6× more (theirs: ready 36 vs power 22),
 * - raises street cred and unspent eddies (8.39 / 28.83 in theirs),
 * - values board unit material ~1.7× more (their flat body 85 per unit),
 * - adds a deck-out cliff below 6 cards (theirs: 66.75 per missing card),
 * - keeps blocker coverage (theirs ignores defense; that is a weakness of
 *   theirs we deliberately do not copy).
 */
export const CHOOMBATTLER_INFORMED_BOARD_WEIGHTS: BoardEvaluationWeights = {
  gigRace: 120,
  streetCred: 8,
  fieldMaterial: 10,
  readyPower: 18,
  blockerCoverage: 18,
  attackPressure: 16,
  handSize: -12,
  availableEddies: 14,
  deckSafety: 8,
  // Gig-denial: the rival's gig plan (wanted dice values, color plan) scored
  // and denied — the Choombattler worker pays ~30 per gig plus plan bonuses,
  // so contesting its plan is worth real weight.
  gigSetup: 24,
  deckPanic: 160,
};

const TERMINAL_SCORE = 1_000_000;

export function evaluateBoard(
  view: FilteredMatchView,
  playerId: string,
  weights: BoardEvaluationWeights = DEFAULT_BOARD_EVALUATION_WEIGHTS,
): number {
  if (view.gameEnded) {
    if (view.winnerId === playerId) return TERMINAL_SCORE;
    if (view.winnerId) return -TERMINAL_SCORE;
    return 0;
  }

  const own = extractBoardFeatures(view, playerId);
  const rivalIds = Object.keys(view.players).filter((id) => id !== playerId);
  if (rivalIds.length === 0) return scoreFeatures(own, weights);
  const late = isLateGigRace(view);
  const positionalWeights = late ? { ...weights, gigRace: 0 } : weights;
  return (
    evaluateLateGigRace(view, playerId) +
    Math.min(
      ...rivalIds.map((rivalId) =>
        scoreFeatureDelta(own, extractBoardFeatures(view, rivalId), positionalWeights),
      ),
    )
  );
}

export function extractBoardFeatures(view: FilteredMatchView, playerId: string): BoardFeatures {
  const player = view.players[playerId];
  if (!player) return emptyFeatures();
  const field = zoneCards(player.zones.field);
  const legends = zoneCards(player.zones.legendArea).filter((card) => !card.faceDown);
  const hasPlayedProgramThisTurn =
    view.playedCardTypesThisTurn[playerId]?.includes("program") === true;
  const readyUnits = field.filter((card) => canAttackThisTurn(card, hasPlayedProgramThisTurn));
  const directAttackers = field.filter((card) =>
    canAttackRivalThisTurn(card, hasPlayedProgramThisTurn),
  );
  const blockers = field.filter(isReadyBlocker);
  const gigCount = player.gigCount;

  return {
    gigRace: gigRaceValue(gigCount),
    streetCred: player.streetCred,
    fieldMaterial:
      field.reduce((total, card) => total + cardMaterialValue(card), 0) +
      legends.reduce((total, card) => total + cardMaterialValue(card) * 0.5, 0),
    readyPower: readyUnits.reduce((total, card) => total + Math.max(0, card.effectivePower), 0),
    blockerCoverage: blockers.reduce(
      (total, card) => total + 1 + Math.max(0, card.effectivePower) / 10,
      0,
    ),
    attackPressure: directAttackers.reduce(
      (total, card) => total + directStealPotential(card.effectivePower),
      0,
    ),
    handSize: zoneCount(player.zones.hand),
    availableEddies: player.availableEddies,
    deckSafety: Math.min(10, zoneCount(player.zones.deck)),
    gigSetup: gigPlanValue(view, playerId),
    deckPanic: deckPanicValue(zoneCount(player.zones.deck)),
  };
}

function scoreFeatureDelta(
  own: BoardFeatures,
  rival: BoardFeatures,
  weights: BoardEvaluationWeights,
): number {
  return (Object.keys(weights) as Array<keyof BoardEvaluationWeights>).reduce(
    (score, key) => score + (own[key] - rival[key]) * weights[key],
    0,
  );
}

function scoreFeatures(features: BoardFeatures, weights: BoardEvaluationWeights): number {
  return (Object.keys(weights) as Array<keyof BoardEvaluationWeights>).reduce(
    (score, key) => score + features[key] * weights[key],
    0,
  );
}

/** 0 at 6+ cards; grows by one per missing card below the 6-card cliff. */
function deckPanicValue(deckCount: number): number {
  return deckCount >= 6 ? 0 : 6 - deckCount;
}

function gigRaceValue(gigCount: number): number {
  const clamped = Math.max(0, Math.min(7, gigCount));
  const pressure = clamped >= 6 ? 8 : clamped >= 5 ? 4 : clamped >= 4 ? 2 : 0;
  return clamped + pressure;
}

function cardMaterialValue(card: FilteredCardView): number {
  const power = Math.max(0, card.effectivePower);
  const printedCost = Math.max(0, card.cost ?? 0);
  const attachedGear = card.attachedGearIds.length * 2;
  const blocker = hasCardRule(card, "blocker") ? 3 : 0;
  const immediateAttack =
    card.keywords.includes("adrenaline") || card.keywords.includes("goSolo") ? 2 : 0;
  const triggers = Math.min(3, card.triggerHints.length);
  return power + printedCost * 1.5 + attachedGear + blocker + immediateAttack + triggers;
}

function directStealPotential(power: number): number {
  if (power <= 0) return 0;
  return 1 + Math.floor(power / 10);
}

function zoneCards(zone: FilteredCardView[] | number | undefined): FilteredCardView[] {
  return Array.isArray(zone) ? zone : [];
}

function zoneCount(zone: FilteredCardView[] | number | undefined): number {
  return Array.isArray(zone) ? zone.length : (zone ?? 0);
}

function emptyFeatures(): BoardFeatures {
  return {
    gigRace: 0,
    streetCred: 0,
    fieldMaterial: 0,
    readyPower: 0,
    blockerCoverage: 0,
    attackPressure: 0,
    handSize: 0,
    availableEddies: 0,
    deckSafety: 0,
    gigSetup: 0,
    deckPanic: 0,
  };
}
