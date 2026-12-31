import { getCard } from "../../../cards/src/runtime-catalog.ts";
import type { Target, TargetFilter, TotalConstraint } from "@tcg/op-types";
import {
  getBaseCost,
  basePower,
  cardMatchesName,
  cardMatchesTrait,
  donCardsOnField,
  effectBlocksFor,
  getCardAttribute,
  getCardCost,
  getCardPower,
  getInstance,
  getKeywords,
  getPlayer,
  getSetBasePower,
  otherSeat,
} from "../shared.ts";
import type { MatchSeat, MatchState } from "../types.ts";

function hasPrintedText(text: string | undefined): boolean {
  const normalized = text?.trim();
  return Boolean(normalized && normalized.toUpperCase() !== "NULL");
}

export function matchesTargetFilter(
  state: MatchState,
  sourceInstanceId: string | null,
  candidateId: string,
  filter: TargetFilter,
  observed?: {
    basePower?: number;
    baseCost?: number;
    keywords?: readonly string[];
    attributes?: readonly string[];
  },
): { supported: boolean; matches: boolean } {
  const candidate = getInstance(state, candidateId);
  const card = getCard(candidate.cardId);

  switch (filter.filter) {
    case "name":
      return { supported: true, matches: cardMatchesName(card, filter.value) };
    case "excludeName":
      return { supported: true, matches: !cardMatchesName(card, filter.value) };
    case "excludeSelf":
      return { supported: true, matches: sourceInstanceId !== candidateId };
    case "trait": {
      const expectedTraits = Array.isArray(filter.value) ? filter.value : [filter.value];
      const hasMatchingTrait = expectedTraits.some((expectedTrait) =>
        cardMatchesTrait(card, expectedTrait, filter.match),
      );
      return {
        supported: true,
        matches: filter.negate ? !hasMatchingTrait : hasMatchingTrait,
      };
    }
    case "attribute":
      return (() => {
        const effective = observed?.attributes ?? getCardAttribute(state, candidateId);
        const matches = effective.includes(filter.value);
        return { supported: true, matches: filter.negate ? !matches : matches };
      })();
    case "cost":
    case "baseCost": {
      const value =
        filter.filter === "cost"
          ? getCardCost(state, candidateId)
          : (observed?.baseCost ?? getBaseCost(state, candidateId));
      switch (filter.comparison) {
        case "eq":
          return { supported: true, matches: value === filter.value };
        case "lt":
          return { supported: true, matches: value < filter.value };
        case "lte":
          return { supported: true, matches: value <= filter.value };
        case "gt":
          return { supported: true, matches: value > filter.value };
        case "gte":
          return { supported: true, matches: value >= filter.value };
      }
      break;
    }
    case "power":
    case "basePower": {
      // 4-9-2-1: a "base power" filter reads the card's base power, so an
      // effect-set base power (getSetBasePower) replaces the printed value,
      // while current-power modifiers (given DON!!, +/- power) do not.
      const value =
        filter.filter === "power"
          ? getCardPower(state, candidateId)
          : (observed?.basePower ?? getSetBasePower(state, candidateId) ?? basePower(card));
      switch (filter.comparison) {
        case "eq":
          return { supported: true, matches: value === filter.value };
        case "lt":
          return { supported: true, matches: value < filter.value };
        case "lte":
          return { supported: true, matches: value <= filter.value };
        case "gt":
          return { supported: true, matches: value > filter.value };
        case "gte":
          return { supported: true, matches: value >= filter.value };
      }
      break;
    }
    case "counter": {
      const value = card.cardType === "character" ? (card.counter ?? 0) : 0;
      switch (filter.comparison) {
        case "eq":
          return { supported: true, matches: value === filter.value };
        case "lt":
          return { supported: true, matches: value < filter.value };
        case "lte":
          return { supported: true, matches: value <= filter.value };
        case "gt":
          return { supported: true, matches: value > filter.value };
        case "gte":
          return { supported: true, matches: value >= filter.value };
      }
      break;
    }
    case "color":
      return { supported: true, matches: card.color.includes(filter.value) };
    case "cardCategory":
      return { supported: true, matches: card.cardType === filter.value };
    case "attachedDon": {
      switch (filter.comparison) {
        case "eq":
          return { supported: true, matches: candidate.attachedDon === filter.value };
        case "lt":
          return { supported: true, matches: candidate.attachedDon < filter.value };
        case "lte":
          return { supported: true, matches: candidate.attachedDon <= filter.value };
        case "gt":
          return { supported: true, matches: candidate.attachedDon > filter.value };
        case "gte":
          return { supported: true, matches: candidate.attachedDon >= filter.value };
      }
      break;
    }
    case "faceUp":
      return { supported: true, matches: candidate.faceUp === filter.value };
    case "state":
      return {
        supported: true,
        matches: filter.value === (candidate.rested ? "rested" : "active"),
      };
    case "hasKeyword": {
      const matches =
        observed?.keywords?.includes(filter.value) ??
        getKeywords(state, candidateId).has(filter.value);
      return { supported: true, matches: filter.negate ? !matches : matches };
    }
    case "hasTrigger": {
      const hasTrigger =
        (card.cardType === "event" || card.cardType === "stage" || card.cardType === "character") &&
        (Boolean(card.trigger) || effectBlocksFor(card, "trigger").length > 0);
      return {
        supported: true,
        matches: filter.value ? hasTrigger : !hasTrigger,
      };
    }
    case "hasEffectType":
      return {
        supported: true,
        matches: filter.negate
          ? !effectBlocksFor(card, filter.value).length
          : effectBlocksFor(card, filter.value).length > 0,
      };
    case "player":
      return {
        supported: true,
        matches:
          filter.value === "self"
            ? candidate.controller === getInstance(state, sourceInstanceId!).controller
            : candidate.controller !== getInstance(state, sourceInstanceId!).controller,
      };
    case "noBaseEffect":
      return {
        supported: true,
        matches:
          !hasPrintedText(card.effect) &&
          !(
            (card.cardType === "character" ||
              card.cardType === "event" ||
              card.cardType === "stage") &&
            hasPrintedText(card.trigger)
          ),
      };
    case "anyOf": {
      const groups = "groups" in filter ? filter.groups : filter.filters.map((nested) => [nested]);
      for (const group of groups) {
        let groupMatches = true;
        for (const nestedFilter of group) {
          const result = matchesTargetFilter(
            state,
            sourceInstanceId,
            candidateId,
            nestedFilter,
            observed,
          );
          if (!result.supported) {
            return { supported: false, matches: false };
          }
          groupMatches &&= result.matches;
        }
        if (groupMatches) {
          return { supported: true, matches: true };
        }
      }
      return { supported: true, matches: false };
    }
    case "allOf": {
      for (const nestedFilter of filter.filters) {
        const result = matchesTargetFilter(
          state,
          sourceInstanceId,
          candidateId,
          nestedFilter,
          observed,
        );
        if (!result.supported || !result.matches) {
          return result;
        }
      }
      return { supported: true, matches: true };
    }
    case "dynamicCost":
      if (!sourceInstanceId) {
        return { supported: false, matches: false };
      }
      const controller = getInstance(state, sourceInstanceId).controller;
      const referenceValue = (() => {
        switch (filter.source) {
          case "opponentLifeCount":
            return getPlayer(state, otherSeat(controller)).life.length;
          case "totalLifeCount":
            return (
              getPlayer(state, controller).life.length +
              getPlayer(state, otherSeat(controller)).life.length
            );
          case "selfLifeCount":
            return getPlayer(state, controller).life.length;
          case "selfDonCount":
            return donCardsOnField(state, controller);
          case "opponentDonCount":
            return donCardsOnField(state, otherSeat(controller));
          case "candidateAttachedDon":
            return candidate.attachedDon;
        }
      })();
      const candidateCost = getCardCost(state, candidateId);
      switch (filter.comparison) {
        case "eq":
          return { supported: true, matches: candidateCost === referenceValue };
        case "lt":
          return { supported: true, matches: candidateCost < referenceValue };
        case "lte":
          return { supported: true, matches: candidateCost <= referenceValue };
        case "gt":
          return { supported: true, matches: candidateCost > referenceValue };
        case "gte":
          return { supported: true, matches: candidateCost >= referenceValue };
      }
  }
}

export function resolveTargetCount(
  state: MatchState,
  controller: MatchSeat,
  sourceInstanceId: string | null,
  target: Target,
): number {
  if (target.count.amountFromMatchingCards) {
    const pool = candidatePoolForTarget(state, controller, sourceInstanceId, {
      player: "self",
      zones: ["character", "leader", "stage"],
      count: { amount: "all" },
      filters: target.count.amountFromMatchingCards,
    });
    return pool.supported ? pool.candidateIds.length : 0;
  }
  return typeof target.count.amount === "number" ? target.count.amount : 0;
}

export function candidatesForTarget(
  state: MatchState,
  controller: MatchSeat,
  sourceInstanceId: string | null,
  target: Target,
): string[] | null {
  const pool = candidatePoolForTarget(state, controller, sourceInstanceId, target);
  if (!pool.supported) {
    return null;
  }

  const filtered = pool.candidateIds;

  const effectiveAmount = resolveTargetCount(state, controller, sourceInstanceId, target);

  if (target.count.amount === "all") {
    if (target.count.upTo || target.totalConstraint) {
      // A total constraint caps the set, so the player must choose which
      // subset to take rather than the engine auto-taking every candidate.
      return filtered.length === 0 ? [] : null;
    }
    return filtered;
  }

  if (target.count.upTo) {
    if (effectiveAmount === 0 || filtered.length === 0) {
      return [];
    }
    return null;
  }

  if (effectiveAmount === 1) {
    if (filtered.length === 0) {
      return [];
    }

    if (filtered.length === 1) {
      return filtered;
    }

    return null;
  }

  if (filtered.length === effectiveAmount) {
    return filtered;
  }

  return null;
}

export function selectionSatisfiesTotalConstraint(
  state: MatchState,
  selectedIds: string[],
  constraint: TotalConstraint | undefined,
): boolean {
  if (!constraint) {
    return true;
  }
  const total = selectedIds.reduce(
    (sum, instanceId) =>
      sum +
      (constraint.property === "power"
        ? getCardPower(state, instanceId)
        : getCardCost(state, instanceId)),
    0,
  );
  switch (constraint.comparison) {
    case "eq":
      return total === constraint.value;
    case "lt":
      return total < constraint.value;
    case "lte":
      return total <= constraint.value;
    case "gt":
      return total > constraint.value;
    case "gte":
      return total >= constraint.value;
  }
}

export function candidatePoolForTarget(
  state: MatchState,
  controller: MatchSeat,
  sourceInstanceId: string | null,
  target: Target,
): { supported: boolean; candidateIds: string[] } {
  const candidateIds: string[] = [];
  const seats =
    target.player === "both" || target.player === "any"
      ? ([controller, otherSeat(controller)] as const)
      : ([target.player === "self" ? controller : otherSeat(controller)] as const);

  for (const seat of seats) {
    const player = getPlayer(state, seat);
    for (const zone of target.zones) {
      switch (zone) {
        case "leader":
          candidateIds.push(player.leaderInstanceId);
          break;
        case "character":
          candidateIds.push(
            ...player.characterArea.filter((entry): entry is string => Boolean(entry)),
          );
          break;
        case "stage":
          if (player.stageArea) {
            candidateIds.push(player.stageArea);
          }
          break;
        case "hand":
          candidateIds.push(...player.hand);
          break;
        case "deck":
          candidateIds.push(...player.deck);
          break;
        case "trash":
          candidateIds.push(...player.trash);
          break;
        case "life":
          candidateIds.push(...player.life);
          break;
        case "field":
          candidateIds.push(player.leaderInstanceId);
          candidateIds.push(
            ...player.characterArea.filter((entry): entry is string => Boolean(entry)),
          );
          if (player.stageArea) {
            candidateIds.push(player.stageArea);
          }
          break;
        case "don":
        case "donDeck":
        case "costArea":
          break;
      }
    }
  }

  // Self still has to be in the requested seat and zone. Narrow by identity
  // before evaluating numeric filters: a cost lookup can itself ask for targets.
  let filtered =
    target.self && sourceInstanceId
      ? candidateIds.includes(sourceInstanceId)
        ? [sourceInstanceId]
        : []
      : [...new Set(candidateIds)];

  if (target.filters) {
    for (const filter of target.filters) {
      const next: string[] = [];
      for (const candidateId of filtered) {
        const result = matchesTargetFilter(state, sourceInstanceId, candidateId, filter);
        if (!result.supported) {
          return { supported: false, candidateIds: filtered };
        }
        if (result.matches) {
          next.push(candidateId);
        }
      }
      filtered = next;
    }
  }

  return { supported: true, candidateIds: filtered };
}
