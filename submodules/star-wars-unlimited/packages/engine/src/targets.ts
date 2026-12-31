import type { SwuComparison, SwuController, SwuTarget } from "@tcg/star-wars-unlimited-types";
import {
  activeAspects,
  deckCards,
  activeTitle,
  effectiveTraits,
  matchesAbilityFilters,
  effectiveKeywords,
  effectivePower,
  effectiveHp,
  getDefinition,
  isUnitInPlay,
  opponentOf,
} from "./state.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

export interface ResolutionContext {
  readonly state: MatchState;
  readonly playerId: PlayerId;
  readonly sourceId: string;
  readonly choices?: Readonly<Record<string, string>>;
}

function compare(value: number, comparison?: SwuComparison): boolean {
  if (!comparison) return true;
  switch (comparison.operator) {
    case "eq":
      return value === comparison.value;
    case "gt":
      return value > comparison.value;
    case "gte":
      return value >= comparison.value;
    case "lt":
      return value < comparison.value;
    case "lte":
      return value <= comparison.value;
  }
}

function controllerMatches(
  card: RuntimeCard,
  controller: SwuController | undefined,
  playerId: PlayerId,
): boolean {
  if (!controller || controller === "any") return true;
  if (controller === "friendly") return card.controller === playerId;
  return card.controller === opponentOf(playerId);
}

function hasTrait(state: MatchState, card: RuntimeCard, trait: string): boolean {
  return effectiveTraits(state, card).some(
    (candidate) => candidate.toLowerCase() === trait.toLowerCase(),
  );
}

export function resolveTarget(target: SwuTarget, context: ResolutionContext): RuntimeCard[] {
  const { state, playerId, sourceId } = context;
  switch (target.type) {
    case "attachedUnit": {
      const source = state.cards[sourceId];
      if (!source) return [];
      return Object.values(state.cards).filter(
        (card) =>
          card.upgrades.includes(source.instanceId) &&
          (target.exhausted === undefined || target.exhausted === card.exhausted),
      );
    }
    case "base":
      return Object.values(state.cards).filter((card) => {
        const definition = getDefinition(state, card.instanceId);
        return (
          card.zone === "base" &&
          definition.cardType === "base" &&
          controllerMatches(card, target.controller, playerId)
        );
      });
    case "card": {
      const matches = (
        target.zones?.length === 1 && target.zones[0] === "deck"
          ? deckCards(state)
          : Object.values(state.cards)
      )
        .filter(
          (card) =>
            !target.sameArenaAs ||
            card.zone === state.cards[context.choices?.[target.sameArenaAs] ?? ""]?.zone,
        )
        .filter(
          (card) =>
            target.enteredThisPhase === undefined ||
            target.enteredThisPhase ===
              (card.playedThisPhase || !!card.deployedThisPhase || !!card.putIntoPlayThisPhase),
        )
        .filter(
          (card) =>
            target.defeatedThisPhase === undefined ||
            target.defeatedThisPhase === !!card.defeatedThisPhase,
        )
        .filter(
          (card) =>
            !target.sharesTraitWithLeader ||
            Object.values(state.cards).some(
              (leader) =>
                leader.controller === playerId &&
                getDefinition(state, leader.instanceId).cardType === "leader" &&
                (leader.zone === "leader" || isUnitInPlay(state, leader)) &&
                effectiveTraits(state, card).some((trait) => hasTrait(state, leader, trait)),
            ),
        )
        .filter((card) => !target.excludeTitle || activeTitle(state, card) !== target.excludeTitle)
        .filter((card) => {
          if (target.maxOverSelectedCost === undefined) return true;
          const selected = context.choices?.selected;
          return (
            !!selected &&
            (getDefinition(state, card.instanceId).cost ?? 0) <=
              (getDefinition(state, selected).cost ?? 0) + target.maxOverSelectedCost
          );
        })
        .filter((card) => {
          if (!target.powerBelow) return true;
          const power = effectivePower(state, card);
          if (target.powerBelow === "source")
            return power < effectivePower(state, state.cards[sourceId]);
          return Object.values(state.cards).some(
            (other) =>
              other.controller === playerId &&
              isUnitInPlay(state, other) &&
              effectivePower(state, other) > power,
          );
        })
        .filter((card) => !target.isHost || card.upgrades.includes(sourceId))
        .filter(
          (card) =>
            !target.sharesTraitWithAlly ||
            Object.values(state.cards).some(
              (ally) =>
                ally.controller === playerId &&
                isUnitInPlay(state, ally) &&
                effectiveTraits(state, card).some((trait) => hasTrait(state, ally, trait)),
            ),
        )
        .filter((card) => controllerMatches(card, target.controller, playerId))
        .filter(
          (card) =>
            target.tokenUpgrade === undefined ||
            target.tokenUpgrade ===
              (card.shield > 0 ||
                card.experience > 0 ||
                card.upgrades.some((id) => getDefinition(state, id).types.includes("token"))),
        )
        .filter((card) => !target.attackedFriendlyBase || card.attackedBaseThisPhase === playerId)
        .filter(
          (card) =>
            !target.excludeChoice || context.choices?.[target.excludeChoice] !== card.instanceId,
        )
        .filter((card) => !target.excludeSelf || card.instanceId !== sourceId)
        .filter((card) => !target.instanceIds || target.instanceIds.includes(card.instanceId))
        .filter((card) => !target.instanceId || card.instanceId === target.instanceId)
        .filter(
          (card) =>
            target.hasWeakness === undefined ||
            target.hasWeakness ===
              card.upgrades.some((id) => getDefinition(state, id).canonicalId === "weakness"),
        )
        .filter(
          (card) =>
            !target.cardTypes?.includes("unit") ||
            !(card.zone === "groundArena" || card.zone === "spaceArena") ||
            target.cardTypes.includes("upgrade") ||
            isUnitInPlay(state, card),
        )
        .filter((card) => !target.zones || target.zones.includes(card.zone))
        .filter((card) => matchesAbilityFilters(state, card, target))
        .filter((card) => card.exhausted === (target.exhausted ?? card.exhausted))
        .filter((card) =>
          target.damaged === undefined
            ? true
            : target.damaged
              ? card.damage > 0
              : card.damage === 0,
        )
        .filter((card) => {
          const definition = getDefinition(state, card.instanceId);
          return (
            (!target.title || activeTitle(state, card) === target.title) &&
            (!target.ids || target.ids.includes(definition.id)) &&
            (!target.cardTypes || target.cardTypes.includes(definition.cardType)) &&
            (!target.aspects ||
              target.aspects.some((aspect) => activeAspects(state, card).includes(aspect))) &&
            (!target.arena ||
              (card.zone === "groundArena" || card.zone === "spaceArena"
                ? card.zone === target.arena + "Arena"
                : definition.arena === target.arena)) &&
            (!target.traits || target.traits.some((trait) => hasTrait(state, card, trait))) &&
            (!target.withoutTraits ||
              target.withoutTraits.every((trait) => !hasTrait(state, card, trait))) &&
            (target.unique === undefined || definition.unique === target.unique) &&
            compare(definition.cost ?? 0, target.cost) &&
            (!target.power || compare(effectivePower(state, card), target.power)) &&
            (!target.hp || compare(effectiveHp(state, card), target.hp)) &&
            (!target.remainingHp ||
              compare(effectiveHp(state, card) - card.damage, target.remainingHp))
          );
        });
      const highest = target.highestPower
        ? Math.max(...matches.map((c) => effectivePower(state, c)))
        : undefined;
      const candidates =
        highest === undefined
          ? matches
          : matches.filter((c) => effectivePower(state, c) === highest);
      return target.limit === undefined ? candidates : candidates.slice(0, target.limit);
    }
    case "choice": {
      const instanceId = context.choices?.[target.id];
      const card = instanceId && state.cards[instanceId] ? state.cards[instanceId] : undefined;
      if (!card) return [];
      const definition = getDefinition(state, card.instanceId);
      if (target.power && !compare(effectivePower(state, card), target.power)) return [];
      if (!controllerMatches(card, target.controller, playerId)) return [];
      if (target.zones && !target.zones.includes(card.zone)) return [];
      if (target.ids && !target.ids.includes(definition.id)) return [];
      if (target.aspects && !target.aspects.some((a) => activeAspects(state, card).includes(a)))
        return [];
      if (target.unique !== undefined && target.unique !== !!definition.unique) return [];
      if (target.cardTypes && !target.cardTypes.includes(definition.cardType)) return [];
      if (target.traits && !target.traits.some((trait) => hasTrait(state, card, trait))) {
        return [];
      }
      if (
        target.keywords &&
        !target.keywords.some((keyword) => effectiveKeywords(state, card).includes(keyword))
      ) {
        return [];
      }
      return [card];
    }
    case "player":
      return [];
    case "self": {
      const card = state.cards[sourceId];
      return card ? [card] : [];
    }
  }
}
