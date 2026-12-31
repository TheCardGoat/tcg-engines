import type {
  Effect,
  DefeatEffect,
  SpendEffect,
  ReturnToHandEffect,
  DrawEffect,
  ModifyGigEffect,
  AdjustGigEffect,
  ModifyPowerEffect,
  MultiplyPowerEffect,
  GrantRuleEffect,
  GrantFightWinAgainstEffect,
  GrantNextFriendlyFightLossDefeatEffect,
  GrantRivalGoSoloCostIncreaseEffect,
  ReadyEffect,
  ReadyEddiesEffect,
  LookAtEffect,
  ScryEffect,
  ScryDestination,
  SearchDeckEffect,
  RivalRevealChoiceEffect,
  DiscardFromHandEffect,
  MoveCardEffect,
  PlayCardEffect,
  AttachCardEffect,
  RemoveFromGameEffect,
  StealGigEffect,
  SwapGigsEffect,
  GrantNextFightWinGigStealEffect,
  TrashFromDeckEffect,
  SellFromDeckEffect,
  IfYouDoEffect,
  DelayedEffect,
  DefeatAtEndOfTurnIfAttacksEffect,
  PreventNextRivalFightDefeatEffect,
  CopyGigValueEffect,
  ForEachFriendlyGigPairEffect,
  CallLegendEffect,
  GrantCostModifierEffect,
  RerollGigEffect,
  RevealTopCardTypeEffect,
  RevealTopCardAndModifyPowerByCostEffect,
  ChooseEffectEffect,
  TargetDSL,
} from "@tcg/cyberpunk-types";
import { isReactStep } from "../../moves/is-react-step.ts";
import type { CardZone } from "@tcg/cyberpunk-types";
import type { Operations } from "../../operations/index.ts";
import type { ResolutionContext } from "../target-resolver.ts";
import {
  resolveTarget,
  resolveNumericValue,
  countFriendlyGigPairs,
  evaluateCondition,
} from "../target-resolver.ts";
import type { CardInstanceId, GigDieId, PlayerId } from "../../types/branded.ts";
import { DIE_MAX_VALUES } from "@tcg/cyberpunk-types";
import { defOf } from "../../state/lookups.ts";
import { listLegalGearAttachHosts } from "../../state/gear-attachment.ts";
import { SeededRNG } from "../../state/rng.ts";
import {
  bottomDeckCardsSimultaneously,
  deckOrderBatches,
  topDeckCardsSimultaneously,
} from "../bottom-deck.ts";
import { privateField } from "../../logging/private-field.ts";
import { formatStolenGigSummary } from "../../logging/stolen-gig-summary.ts";
import { computeEffectiveCost } from "../../moves/compute-effective-cost.ts";
import { playSelectedCard } from "../../moves/play-selected-card.ts";
import { availableEddies } from "../../moves/eddie-resources.ts";
import {
  removeFromGame,
  removeFromGameIfLegendMovesToInvalidArea,
} from "../../moves/remove-from-game.ts";
import { buildEffectGigStealPrevention, resolveEffectDefeats } from "../../moves/resolve-attack.ts";
import { effectLogName } from "../../logging/effect-name.ts";
import {
  buildEffectTargetActionLogDetails,
  buildTargetResolvedActionLog,
  classifyEffectTargets,
  type EffectTargetActionLogDetails,
} from "../../logging/effect-target.ts";
import { filterGigsByAttackerPowerCap, getEffectiveRules } from "../../active-effects/index.ts";

export type EffectHandlerResult =
  | { status: "resolved" }
  | { status: "noAction" }
  | { status: "suspended"; pendingChoice: unknown }
  | { status: "partial"; remaining: Effect[] };

export type EffectHandler<E> = (
  effect: E,
  ctx: ResolutionContext,
  ops: Operations,
) => EffectHandlerResult;

function warnMissingPlayerState(handler: string, playerId: PlayerId, ctx: ResolutionContext): void {
  console.warn("[cyberpunk-engine] effect handler skipped missing player state", {
    handler,
    playerId,
    sourceCardId: ctx.sourceCardId,
    sourcePlayerId: ctx.sourcePlayerId,
    abilityIndex: ctx.abilityIndex,
  });
}

function handleDefeat(
  effect: DefeatEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx) as CardInstanceId[];
  if (targets.length === 0) return { status: "noAction" };
  const eventsBefore = ops.event.getEmittedEvents().length;
  resolveEffectDefeats(ctx.state, ops, targets, ctx.sourceCardId);
  const pending = ctx.state.G.turnMetadata.pendingChoice;
  if (pending?.type === "redirectDefeat" || pending?.type === "chooseSacrificialGear") {
    return { status: "suspended", pendingChoice: pending };
  }
  const defeatedTarget = ops.event
    .getEmittedEvents()
    .slice(eventsBefore)
    .some((event) => event.type === "cardDefeated" && targets.includes(event.cardId));
  return defeatedTarget ? { status: "resolved" } : { status: "noAction" };
}

function handleSpend(
  effect: SpendEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = sourceCard ? defOf(sourceCard).displayName : "That effect";
  for (const id of targets) {
    const card = ctx.state.G.cardIndex[id as string];
    if (card?.meta.spent) {
      // Official FAQ: an already-spent Unit is a legal target and the spend
      // no-ops — say so instead of resolving silently.
      ops.event.emit({
        type: "actionLog",
        messageKey: "effect.spend.skippedAlreadySpent",
        params: { sourceCardName, targetName: defOf(card).displayName ?? defOf(card).name },
        playerId: card.controllerId,
        category: "effect",
        cardIds: [id as string],
      });
      continue;
    }
    ops.card.spend(id as CardInstanceId);
  }
  return { status: "resolved" };
}

function handleReturnToHand(
  effect: ReturnToHandEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    const card = ctx.state.G.cardIndex[id];
    // An earlier pending effect can remove the Unit before its return resolves.
    if (!card || (effect.target.selector === "self" && card.zone !== "field")) continue;
    if (card.meta.attachedToId) {
      ops.card.detachGear(id as CardInstanceId);
    } else {
      ops.card.moveAttachedGear(id as CardInstanceId, "hand");
    }
    ops.zone.moveCard(id as CardInstanceId, "hand", card.ownerId);
    removeFromGameIfLegendMovesToInvalidArea(ctx.state, ops, id as CardInstanceId);
  }
  return { status: "resolved" };
}

function resolveRelativePlayer(relative: string | undefined, ctx: ResolutionContext): PlayerId {
  if (!relative || relative === "friendly" || relative === "owner") return ctx.sourcePlayerId;
  if (relative === "rival") {
    return ctx.state.ctx.playerIds.find((id) => id !== ctx.sourcePlayerId)!;
  }
  return ctx.sourcePlayerId;
}

function handleDraw(
  effect: DrawEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const amount = resolveNumericValue(effect.amount, ctx);
  ops.zone.drawCards(playerId, amount);
  return { status: "resolved" };
}

function handleRevealTopCardAndModifyPowerByCost(
  effect: RevealTopCardAndModifyPowerByCostEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  const topCardId = player?.zones.deck[0];
  if (!topCardId) return { status: "noAction" };

  const topCard = ctx.state.G.cardIndex[topCardId as string];
  if (!topCard) return { status: "noAction" };
  const topCardDefinition = defOf(topCard);

  ops.event.emit({
    type: "actionLog",
    messageKey: "move.searchDeck.revealNamed",
    params: {
      count: 1,
      revealedCardNames: topCardDefinition.displayName ?? topCardDefinition.name,
    },
    playerId,
    category: "search",
    cardIds: [topCardId],
  });
  ops.event.emit({
    type: "cardsRevealed",
    cardIds: [topCardId],
    playerId,
    audience: "public",
    fromZone: "deck",
    ownerId: playerId,
    sourceCardId: ctx.sourceCardId,
  });
  ops.zone.moveCard(topCardId, "hand", playerId);

  const power = topCardDefinition.cost ?? 0;
  if (power <= 0) return { status: "resolved" };

  for (const targetId of resolveTarget(effect.target, ctx)) {
    ops.game.addActiveEffect({
      id: `e${ctx.state.G.nextEffectId}`,
      sourceCardId: ctx.sourceCardId,
      targetCardId: targetId as CardInstanceId,
      kind: "powerModifier",
      powerModifier: power,
      duration: effect.duration,
      origin: "imperative",
      abilityIndex: ctx.abilityIndex,
    });
  }

  return { status: "resolved" };
}

function handleModifyGig(
  effect: ModifyGigEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    const die = ctx.state.G.gigDice[id];
    if (!die) continue;
    let value = effect.value;
    if (effect.operation === "increase") value = die.faceValue + value;
    else if (effect.operation === "decrease") value = die.faceValue - value;
    const maxVal = DIE_MAX_VALUES[die.dieType];
    value = Math.min(Math.max(value, 1), maxVal);
    ops.gig.setGigValue(id as GigDieId, value, ctx.sourcePlayerId, ctx.sourcePlayerId);
  }
  return { status: "resolved" };
}

function handleAdjustGig(
  effect: AdjustGigEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    const die = ctx.state.G.gigDice[id];
    if (!die) continue;
    ops.game.setPendingChoice({
      type: "chooseTarget",
      chooserId: ctx.sourcePlayerId,
      effectId: id,
      payload: {
        type: "adjustGig",
        dieId: id as GigDieId,
        direction: effect.direction,
        maxAmount: effect.maxAmount,
        chooseUpTo: effect.chooseUpTo,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
      },
    });
    return { status: "suspended", pendingChoice: { dieId: id, effect } };
  }
  return { status: "resolved" };
}

function handleModifyPower(
  effect: ModifyPowerEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  const value = resolveNumericValue(effect.value, ctx);
  if (targets.length === 0) return { status: "noAction" };
  for (const id of targets) {
    if (effect.duration === "permanent") {
      ops.card.setMeta(id as CardInstanceId, {
        powerModifier: (ctx.state.G.cardIndex[id]?.meta.powerModifier ?? 0) + value,
      });
    } else {
      ops.game.addActiveEffect({
        id: `e${ctx.state.G.nextEffectId}`,
        sourceCardId: ctx.sourceCardId,
        targetCardId: id as CardInstanceId,
        kind: "powerModifier",
        powerModifier: value,
        powerModifierFormula: effect.recalculate
          ? {
              value: effect.value,
              sourcePlayerId: ctx.sourcePlayerId,
              contextTargets: Object.fromEntries(
                Object.entries(ctx.contextTargets).map(([key, ids]) => [key, [...ids]]),
              ),
              boundTargets: Object.fromEntries(
                Object.entries(ctx.boundTargets).map(([key, ids]) => [key, [...ids]]),
              ),
            }
          : undefined,
        duration: effect.duration,
        origin: "imperative",
        abilityIndex: ctx.abilityIndex,
        conditions: effect.whileFighting
          ? [{ condition: "fightKind", target: { selector: "self" }, kind: "fight" }]
          : effect.conditions,
      });
    }
  }
  const source = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  ops.event.emit({
    type: "actionLog",
    messageKey: "effect.modifyPower.resolved",
    params: {
      sourceCardName: source ? defOf(source).displayName : "Unknown card",
      targetNames: targets
        .map((id) => {
          const target = ctx.state.G.cardIndex[id];
          return target ? defOf(target).displayName : "Unknown card";
        })
        .join(", "),
      powerChange: value >= 0 ? `+${value}` : String(value),
    },
    playerId: ctx.sourcePlayerId,
    category: "effect",
    cardIds: [ctx.sourceCardId as string, ...targets],
  });
  return { status: "resolved" };
}

function handleMultiplyPower(
  effect: MultiplyPowerEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    if (effect.duration === "permanent") {
      const card = ctx.state.G.cardIndex[id as string];
      const currentMod = card?.meta.powerMultiplier ?? 1;
      ops.card.setMeta(id as CardInstanceId, {
        powerMultiplier: currentMod * effect.multiplier,
      });
    } else {
      ops.game.addActiveEffect({
        id: `e${ctx.state.G.nextEffectId}`,
        sourceCardId: ctx.sourceCardId,
        targetCardId: id as CardInstanceId,
        kind: "powerMultiplier",
        powerMultiplier: effect.multiplier,
        duration: effect.duration,
        origin: "imperative",
        abilityIndex: ctx.abilityIndex,
      });
    }
  }
  return { status: "resolved" };
}

function handleGrantRule(
  effect: GrantRuleEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = sourceCard ? defOf(sourceCard).displayName : "That effect";
  const targetNames = targets
    .map((id) => {
      const card = ctx.state.G.cardIndex[id as string];
      return card ? defOf(card).displayName : null;
    })
    .filter((name): name is string => Boolean(name))
    .join(", ");
  for (const id of targets) {
    ops.game.addActiveEffect({
      id: `e${ctx.state.G.nextEffectId}`,
      sourceCardId: ctx.sourceCardId,
      targetCardId: id as CardInstanceId,
      kind: "grantRule",
      rule: effect.rule,
      remainingUses: effect.uses,
      duration: effect.duration,
      ...(effect.duration === "untilSourceNextTurn"
        ? { expiresAtStartOfTurnForPlayerId: ctx.sourcePlayerId }
        : {}),
      origin: "imperative",
      abilityIndex: ctx.abilityIndex,
    });
    // Animation/log channel for the rule application itself; the animation
    // builder turns cantAttack grants into a debuff beat on the affected card.
    ops.event.emit({ type: "ruleGranted", cardId: id as CardInstanceId, rule: effect.rule });
  }
  if (effect.rule === "cantAttack" && targetNames) {
    ops.event.emit({
      type: "actionLog",
      messageKey: "trigger.grantRule.cantAttack",
      params: {
        sourceCardName,
        targetNames,
      },
      playerId: ctx.sourcePlayerId,
      category: "trigger",
      cardIds: [ctx.sourceCardId as string, ...targets.map((id) => id as string)],
    });
  }
  return { status: "resolved" };
}

function handleGrantFightWinAgainst(
  effect: GrantFightWinAgainstEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    ops.game.addActiveEffect({
      id: `e${ctx.state.G.nextEffectId}`,
      sourceCardId: ctx.sourceCardId,
      targetCardId: id as CardInstanceId,
      kind: "winsFightsAgainst",
      winsFightsAgainst: { classifications: effect.classifications },
      duration: effect.duration === "permanent" ? "continuous" : effect.duration,
      origin: "imperative",
      abilityIndex: ctx.abilityIndex,
    });
  }
  return { status: "resolved" };
}

function handleGrantNextFriendlyFightLossDefeat(
  effect: GrantNextFriendlyFightLossDefeatEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  ops.game.addActiveEffect({
    id: `e${ctx.state.G.nextEffectId}`,
    sourceCardId: ctx.sourceCardId,
    targetCardId: ctx.sourceCardId,
    kind: "defeatRivalOnNextFriendlyFightLoss",
    playerId: ctx.sourcePlayerId,
    duration: effect.duration,
    origin: "imperative",
    abilityIndex: ctx.abilityIndex,
  });
  return { status: "resolved" };
}

function handleGrantRivalGoSoloCostIncrease(
  effect: GrantRivalGoSoloCostIncreaseEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  ops.game.addActiveEffect({
    id: `e${ctx.state.G.nextEffectId}`,
    sourceCardId: ctx.sourceCardId,
    targetCardId: ctx.sourceCardId,
    kind: "rivalGoSoloCostIncrease",
    playerId: ctx.sourcePlayerId,
    amount: effect.amount,
    duration: effect.duration === "permanent" ? "continuous" : effect.duration,
    origin: "imperative",
    abilityIndex: ctx.abilityIndex,
  });
  return { status: "resolved" };
}

function handleChooseEffect(
  effect: ChooseEffectEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const offered = effect.options.filter((option) => {
    if (!option.conditions || option.conditions.length === 0) return true;
    return option.conditions.every((condition) => evaluateCondition(condition, ctx));
  });
  if (offered.length === 0) return { status: "resolved" };
  // Single remaining option auto-resolves (e.g. Pyramid Song "both" when d4 is min).
  if (offered.length === 1) {
    return { status: "partial", remaining: [...offered[0]!.effects] };
  }
  ops.game.setPendingChoice({
    type: "chooseEffect",
    chooserId: effect.chooser ? resolveRelativePlayer(effect.chooser, ctx) : ctx.sourcePlayerId,
    effectId: ctx.state.G.turnMetadata.currentTrigger?.id ?? "",
    payload: {
      options: offered.map((option) => ({
        id: option.id,
        label: option.label,
        effects: option.effects,
      })),
      sourceCardId: ctx.sourceCardId,
      sourcePlayerId: ctx.sourcePlayerId,
      abilityIndex: ctx.abilityIndex,
      boundTargets: { ...ctx.boundTargets },
      contextTargets: { ...ctx.contextTargets },
    },
  });
  return { status: "suspended", pendingChoice: effect };
}

function handleGrantCostModifier(
  effect: GrantCostModifierEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  // An activated effect captures its calculated discount when the player uses
  // it. Static cost modifiers are projected continuously by active-effects;
  // imperative modifiers must not recalculate their count when a later card
  // is played.
  const costModifier =
    effect.modifier.reducer === "perTargetCount"
      ? {
          reducer: "flat" as const,
          amount:
            resolveTarget(effect.modifier.target, ctx).length * effect.modifier.reductionPerCount,
          min: effect.modifier.min,
        }
      : effect.modifier;
  ops.game.addActiveEffect({
    id: `e${ctx.state.G.nextEffectId}`,
    sourceCardId: ctx.sourceCardId,
    targetCardId: ctx.sourceCardId,
    kind: "costModifier",
    costModifier,
    appliesTo: effect.appliesTo,
    playerId,
    remainingUses: effect.uses,
    duration: effect.duration,
    origin: "imperative",
    abilityIndex: ctx.abilityIndex,
  });
  return { status: "resolved" };
}

function handleRerollGig(
  effect: RerollGigEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  const rng = new SeededRNG(ctx.state.ctx.seed);
  if (ctx.state.ctx.rngState) rng.setState(ctx.state.ctx.rngState);

  for (const id of targets) {
    const die = ctx.state.G.gigDice[id];
    if (!die) continue;
    const previousValue = die.faceValue;
    const newValue = rng.rollDie(die.dieType);
    die.faceValue = newValue;
    ops.event.emit({
      type: "gigDieRolled",
      dieId: id as GigDieId,
      dieType: die.dieType,
      result: newValue,
      previousValue,
      playerId: die.ownerId,
      origin: "reroll",
    });
    ops.event.emit({
      type: "gigValueChanged",
      sourcePlayerId: ctx.sourcePlayerId,
      dieId: id as GigDieId,
      previousValue,
      newValue,
      playerId: die.ownerId,
    });
  }

  ctx.state.ctx.rngState = rng.getState();
  return targets.length > 0 ? { status: "resolved" } : { status: "noAction" };
}

function handleRevealTopCardType(
  effect: RevealTopCardTypeEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player || player.zones.deck.length === 0) return { status: "noAction" };

  ops.game.setPendingChoice({
    type: "chooseCardType",
    chooserId: playerId,
    effectId: ctx.state.G.turnMetadata.currentTrigger?.id ?? "",
    payload: {
      cardTypes: effect.cardTypes,
      sourceCardId: ctx.sourceCardId,
      sourcePlayerId: ctx.sourcePlayerId,
      abilityIndex: ctx.abilityIndex,
    },
  });
  return { status: "suspended", pendingChoice: effect };
}

function handleDefeatAtEndOfTurnIfAttacks(
  effect: DefeatAtEndOfTurnIfAttacksEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    ops.game.addActiveEffect({
      id: `e${ctx.state.G.nextEffectId}`,
      sourceCardId: ctx.sourceCardId,
      targetCardId: id as CardInstanceId,
      kind: "defeatAtEndOfTurnIfAttacked",
      duration: "turn",
      origin: "imperative",
      abilityIndex: ctx.abilityIndex,
      triggered: false,
    });
  }
  return targets.length > 0 ? { status: "resolved" } : { status: "noAction" };
}

function handlePreventNextRivalFightDefeat(
  effect: PreventNextRivalFightDefeatEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  ops.game.addActiveEffect({
    id: `e${ctx.state.G.nextEffectId}`,
    sourceCardId: ctx.sourceCardId,
    targetCardId: ctx.sourceCardId,
    kind: "preventNextRivalFightDefeat",
    playerId: ctx.sourcePlayerId,
    duration: effect.duration,
    origin: "imperative",
    abilityIndex: ctx.abilityIndex,
  });
  return { status: "resolved" };
}

function handleReady(
  effect: ReadyEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    if (getEffectiveRules(ctx.state, id).includes("cantReady")) continue;
    ops.card.ready(id as CardInstanceId);
  }
  return { status: "resolved" };
}

function handleReadyEddies(
  effect: ReadyEddiesEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  ops.game.readyEddies(playerId, effect.amount);
  return { status: "resolved" };
}

function handleLookAt(
  effect: LookAtEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  if (targets.length === 0) return { status: "noAction" };
  const firstTarget = targets.length > 0 ? ctx.state.G.cardIndex[targets[0] as string] : undefined;
  const revealedGroups = new Map<
    string,
    { cardIds: CardInstanceId[]; fromZone: CardZone; ownerId: PlayerId }
  >();
  for (const id of targets) {
    const card = ctx.state.G.cardIndex[id as string];
    if (!card) continue;
    const key = `${card.ownerId}:${card.zone}`;
    const group = revealedGroups.get(key);
    if (group) group.cardIds.push(id as CardInstanceId);
    else
      revealedGroups.set(key, {
        cardIds: [id as CardInstanceId],
        fromZone: card.zone,
        ownerId: card.ownerId,
      });
  }
  for (const group of revealedGroups.values()) {
    ops.event.emit({
      type: "cardsRevealed",
      playerId: ctx.sourcePlayerId,
      audience: effect.revealToOpponent ? "public" : "private",
      sourceCardId: ctx.sourceCardId,
      ...group,
    });
  }
  if (effect.revealToOpponent) {
    for (const id of targets) {
      ops.card.setMeta(id as CardInstanceId, { revealed: true });
    }
  }
  if (targets.length > 0 && firstTarget) {
    ops.log.emit({
      type: "lookAtCards",
      sourceCardId: ctx.sourceCardId,
      playerId: ctx.sourcePlayerId,
      ownerId: firstTarget.ownerId,
      zone: firstTarget.zone,
      timestamp: Date.now(),
      turnNumber: ctx.state.G.turnMetadata.turnNumber,
      cardIds: privateField(targets as CardInstanceId[], [ctx.sourcePlayerId]),
    });
  }
  return { status: "resolved" };
}

function scryDestinationRequiresChoice(destination: ScryDestination): boolean {
  if (destination.remainder) return false;
  return destination.min !== undefined || destination.max !== undefined;
}

function cardMatchesScryDestination(
  cardId: CardInstanceId,
  destination: ScryDestination,
  ctx: ResolutionContext,
): boolean {
  if (!destination.target) return true;
  return resolveTarget(destination.target, ctx).includes(cardId);
}

function moveScryCardToZone(
  cardId: CardInstanceId,
  zone: ScryDestination["zone"],
  playerId: PlayerId,
  ctx: ResolutionContext,
  ops: Operations,
): void {
  const destination = zone === "deckBottom" || zone === "deckTop" ? "deck" : zone;
  if (zone === "deckBottom") {
    const player = ctx.state.G.players[playerId as string];
    const idx = player?.zones.deck.indexOf(cardId);
    if (idx !== undefined && idx !== -1) player?.zones.deck.splice(idx, 1);
    player?.zones.deck.push(cardId);
    return;
  }
  if (zone === "deckTop") {
    const player = ctx.state.G.players[playerId as string];
    const idx = player?.zones.deck.indexOf(cardId);
    if (idx !== undefined && idx !== -1) player?.zones.deck.splice(idx, 1);
    player?.zones.deck.unshift(cardId);
    return;
  }
  ops.zone.moveCard(cardId, destination as CardZone, playerId);
}

function handleScry(
  effect: ScryEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  const lookCount = Math.min(effect.amount, player?.zones.deck.length ?? 0);
  const revealedCardIds = player?.zones.deck.slice(0, lookCount) ?? [];
  const revealedCardNames = revealedCardIds.map((cardId) => {
    const card = ctx.state.G.cardIndex[cardId];
    if (!card) throw new Error(`Searched card missing from index: ${cardId}`);
    const definition = defOf(card);
    return definition.displayName ?? definition.name;
  });

  // Emit reveal log with card IDs for UI visibility
  ops.event.emit({
    type: "actionLog",
    messageKey: "move.searchDeck.reveal",
    params: { count: lookCount },
    playerId,
    category: "search",
    cardIds: revealedCardIds.map((id) => id as string),
  });
  ops.log.emit({
    type: "searchDeck",
    playerId,
    timestamp: Date.now(),
    turnNumber: ctx.state.G.turnMetadata.turnNumber,
    revealedCount: revealedCardIds.length,
    revealed: privateField(revealedCardIds as CardInstanceId[], [playerId]),
    revealedCardNames: privateField(revealedCardNames, [playerId]),
  });

  if (revealedCardIds.length === 0) {
    ops.event.emit({
      type: "searchPerformed",
      playerId,
      zone: "deck",
      found: 0,
    });
    ops.event.emit({
      type: "actionLog",
      messageKey: "move.resolveSearchDeck",
      params: { count: 0, looked: 0 },
      playerId,
      category: "search",
      cardIds: [],
    });
    return { status: "resolved" };
  }

  const destinations = effect.destinations;
  const requiresChoice = destinations.some(scryDestinationRequiresChoice);
  if (!requiresChoice) {
    const assigned = new Set<CardInstanceId>();
    const selectedIds: CardInstanceId[] = [];
    const selectedMoves: Array<{ cardId: CardInstanceId; zone: ScryDestination["zone"] }> = [];
    const remainderDestination =
      destinations.find((destination) => destination.remainder) ??
      ({ zone: "deckBottom", remainder: true } satisfies ScryDestination);

    for (const destination of destinations) {
      if (destination.remainder) continue;
      const matching = revealedCardIds.filter(
        (id) => !assigned.has(id) && cardMatchesScryDestination(id, destination, ctx),
      );
      for (const cardId of matching) {
        assigned.add(cardId);
        selectedIds.push(cardId);
        selectedMoves.push({ cardId, zone: destination.zone });
      }
    }

    const remainderIds = revealedCardIds.filter((id) => !assigned.has(id));
    const foundDestination = destinations.find((entry) => !entry.remainder);
    const destination = foundDestination?.zone ?? "hand";
    const shouldRevealSelected = foundDestination?.reveal === true;
    const selectedCardNames = selectedIds
      .map((cardId) => ctx.state.G.cardIndex[cardId])
      .filter((card): card is NonNullable<typeof card> => card !== undefined)
      .map((card) => defOf(card).displayName ?? defOf(card).name);

    if (selectedIds.length > 0 && shouldRevealSelected) {
      ops.event.emit({
        type: "cardsRevealed",
        cardIds: selectedIds.map((id) => id as CardInstanceId),
        playerId,
        audience: "public",
        fromZone: "deck",
        ownerId: playerId,
        sourceCardId: ctx.sourceCardId,
      });
      ops.event.emit({
        type: "actionLog",
        messageKey: "move.searchDeck.revealSelected",
        params: {
          count: selectedIds.length,
          revealedCardNames: selectedCardNames.join(", "),
        },
        playerId,
        category: "search",
        cardIds: selectedIds,
      });
    }

    for (const { cardId, zone } of selectedMoves) {
      moveScryCardToZone(cardId, zone, playerId, ctx, ops);
    }

    if (remainderDestination.order === "random") {
      const rng = new SeededRNG(ctx.state.ctx.seed);
      const shuffled = rng.shuffle(remainderIds);
      remainderIds.splice(0, remainderIds.length, ...shuffled);
    } else {
      // Keep original revealed order by default.
    }
    for (const cardId of remainderIds) {
      moveScryCardToZone(cardId as CardInstanceId, remainderDestination.zone, playerId, ctx, ops);
    }

    ops.event.emit({
      type: "searchPerformed",
      playerId,
      zone: "deck",
      found: selectedIds.length,
    });

    ops.event.emit({
      type: "actionLog",
      messageKey: "move.resolveSearchDeck",
      params: {
        count: selectedIds.length,
        looked: revealedCardIds.length,
      },
      playerId,
      category: "search",
      cardIds: selectedIds,
    });
    if (selectedIds.length > 0 && shouldRevealSelected) {
      ops.event.emit({
        type: "actionLog",
        messageKey: "move.resolveSearchDeckNamed",
        params: {
          count: selectedIds.length,
          looked: revealedCardIds.length,
          destination,
          selectedCardNames: selectedCardNames.join(", "),
          remainderCount: remainderIds.length,
        },
        playerId,
        category: "search",
        cardIds: selectedIds,
      });
    }

    return { status: "resolved" };
  }

  const choiceDestinations = destinations.map((destination) =>
    normalizeScryDestinationForRevealedCards(destination, revealedCardIds, ctx),
  );

  ops.game.setPendingChoice({
    type: "scry",
    chooserId: playerId,
    effectId: "",
    payload: {
      ...effect,
      destinations: choiceDestinations,
      revealedCardIds,
      sourceCardId: ctx.sourceCardId,
      sourcePlayerId: ctx.sourcePlayerId,
      abilityIndex: ctx.abilityIndex,
      contextTargets: { ...ctx.contextTargets },
      boundTargets: { ...ctx.boundTargets },
    },
  });

  return { status: "suspended", pendingChoice: effect };
}

function normalizeScryDestinationForRevealedCards(
  destination: ScryDestination,
  revealedCardIds: readonly CardInstanceId[],
  ctx: ResolutionContext,
): ScryDestination {
  if (destination.remainder) return destination;
  const matchingCount = revealedCardIds.filter((cardId) =>
    cardMatchesScryDestination(cardId, destination, ctx),
  ).length;
  return {
    ...destination,
    min: Math.min(destination.min ?? 0, matchingCount),
    ...(destination.max === undefined ? {} : { max: Math.min(destination.max, matchingCount) }),
  };
}

function handleSearchDeck(
  effect: SearchDeckEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const selectionLimitContext =
    effect.select.kind === "upTo" &&
    typeof effect.select.max !== "number" &&
    effect.select.max.type === "basePlusPerCount"
      ? {
          kind: "basePlusPerCount" as const,
          base: effect.select.max.base,
          multiplier: effect.select.max.multiplier,
          matchCount: resolveTarget(effect.select.max.target, ctx).length,
          countedTarget:
            effect.select.max.target.selector === "gig"
              ? {
                  selector: "gig" as const,
                  controller: effect.select.max.target.controller ?? "friendly",
                  ...(effect.select.max.target.minValue === undefined
                    ? {}
                    : { minValue: effect.select.max.target.minValue }),
                  ...(effect.select.max.target.maxValue === undefined
                    ? {}
                    : { maxValue: effect.select.max.target.maxValue }),
                }
              : { selector: "other" as const },
        }
      : undefined;
  const destinations: ScryDestination[] = [
    {
      zone: effect.destination,
      target: effect.target,
      reveal: effect.reveal,
      ...(effect.select.kind === "upTo"
        ? {
            min: effect.select.min === undefined ? 0 : resolveNumericValue(effect.select.min, ctx),
            max: resolveNumericValue(effect.select.max, ctx),
            ...(selectionLimitContext === undefined ? {} : { selectionLimitContext }),
          }
        : {}),
    },
    {
      zone: effect.remainder?.zone ?? "deckBottom",
      remainder: true,
      order: effect.remainder?.order,
    },
  ];

  return handleScry(
    {
      effect: "scry",
      player: effect.player,
      amount: effect.lookCount,
      destinations,
      conditions: effect.conditions,
      optional: effect.optional,
    },
    ctx,
    ops,
  );
}

function handleRivalRevealChoice(
  effect: RivalRevealChoiceEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const chooserId = resolveRelativePlayer("rival", { ...ctx, sourcePlayerId: playerId });
  const player = ctx.state.G.players[playerId as string];
  const lookCount = Math.min(effect.lookCount, player?.zones.deck.length ?? 0);
  const revealedCardIds = player?.zones.deck.slice(0, lookCount) ?? [];
  const revealedCardNames = revealedCardIds
    .map((cardId) => ctx.state.G.cardIndex[cardId as string])
    .filter((card): card is NonNullable<typeof card> => card !== undefined)
    .map((card) => {
      const definition = defOf(card);
      return definition.displayName ?? definition.name;
    });

  ops.event.emit({
    type: "actionLog",
    messageKey:
      revealedCardNames.length > 0 ? "move.searchDeck.revealNamed" : "move.searchDeck.reveal",
    params:
      revealedCardNames.length > 0
        ? {
            count: lookCount,
            revealedCardNames: privateField(revealedCardNames.join(", "), [playerId, chooserId]),
          }
        : { count: lookCount },
    playerId,
    category: "search",
    cardIds: revealedCardIds.map((id) => id as string),
  });
  ops.log.emit({
    type: "searchDeck",
    playerId,
    timestamp: Date.now(),
    turnNumber: ctx.state.G.turnMetadata.turnNumber,
    revealedCount: revealedCardIds.length,
    revealed: privateField(revealedCardIds as CardInstanceId[], [playerId, chooserId]),
    revealedCardNames: privateField(revealedCardNames, [playerId, chooserId]),
  });
  if (revealedCardIds.length > 0) {
    ops.event.emit({
      type: "cardsRevealed",
      cardIds: revealedCardIds,
      playerId: chooserId,
      audience: "private",
      // Both the deck owner and the destination chooser legally see the
      // identities; the animation must not face-down either seat's cue.
      viewers: [playerId, chooserId],
      fromZone: "deck",
      ownerId: playerId,
      sourceCardId: ctx.sourceCardId,
    });
  }

  ops.game.setPendingChoice({
    type: "revealDestination",
    chooserId,
    effectId: "",
    payload: {
      player: playerId,
      destinations: effect.destinations,
      revealedCardIds,
      sourceCardId: ctx.sourceCardId,
      sourcePlayerId: ctx.sourcePlayerId,
      drawIfDestination: effect.drawIfDestination
        ? {
            destination: effect.drawIfDestination.destination,
            player: resolveRelativePlayer(effect.drawIfDestination.player, ctx),
            amount: effect.drawIfDestination.amount,
          }
        : undefined,
    },
  });

  return { status: "suspended", pendingChoice: effect };
}

function discardCandidates(effect: DiscardFromHandEffect, ctx: ResolutionContext): string[] {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player) return [];
  return effect.target
    ? resolveTarget(effect.target, ctx).filter((id) =>
        player.zones.hand.includes(id as CardInstanceId),
      )
    : player.zones.hand.map((id) => id as string);
}

function discardAmount(effect: DiscardFromHandEffect, eligibleCount: number): number {
  return effect.amount === "all" ? eligibleCount : Math.min(effect.amount, eligibleCount);
}

function completesDiscardInstruction(
  effect: DiscardFromHandEffect,
  eligibleCount: number,
): boolean {
  return effect.amount === "all" || eligibleCount >= effect.amount;
}

function handleDiscardFromHand(
  effect: DiscardFromHandEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player) {
    warnMissingPlayerState("handleDiscardFromHand", playerId, ctx);
    return { status: "resolved" };
  }
  const eligibleIds = discardCandidates(effect, ctx);
  const amount = discardAmount(effect, eligibleIds.length);
  if (amount === 0) return { status: "noAction" };
  if (effect.amount === "all") {
    for (const cardId of eligibleIds) {
      ops.zone.moveCard(cardId as CardInstanceId, "trash", playerId);
    }
    const current = ctx.state.G.turnMetadata.currentTrigger;
    if (current) {
      current.contextTargets = {
        ...current.contextTargets,
        discardedCards: [...(current.contextTargets["discardedCards"] ?? []), ...eligibleIds],
      };
    }
    ctx.contextTargets.discardedCards = [
      ...(ctx.contextTargets["discardedCards"] ?? []),
      ...eligibleIds,
    ];
    return { status: "resolved" };
  }
  if (amount > 1 || eligibleIds.length > amount) {
    ops.game.setPendingChoice({
      type: "chooseTarget",
      chooserId: playerId,
      effectId: "",
      payload: {
        type: "discardFromHand",
        amount,
        player: effect.player,
        targetKind: "card",
        eligibleIds,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        contextTargets: ctx.contextTargets,
        boundTargets: ctx.boundTargets,
        logReason: effect.logReason,
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }
  for (let i = 0; i < amount; i++) {
    const cardId = eligibleIds[i];
    if (!cardId) break;
    ops.zone.moveCard(cardId as CardInstanceId, "trash", playerId);
  }
  const current = ctx.state.G.turnMetadata.currentTrigger;
  const discarded = eligibleIds.slice(0, amount);
  if (current) {
    current.contextTargets = {
      ...current.contextTargets,
      discardedCards: [...(current.contextTargets["discardedCards"] ?? []), ...discarded],
    };
  }
  ctx.contextTargets.discardedCards = [
    ...(ctx.contextTargets["discardedCards"] ?? []),
    ...discarded,
  ];
  return { status: "resolved" };
}

function handleMoveCard(
  effect: MoveCardEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);

  // Optional move with attachTo: create a pending choice for the player to select one card.
  if (effect.optional && effect.attachTo) {
    if (targets.length === 0) return { status: "noAction" };
    const resolvedAttachToId = resolveTarget(effect.attachTo, ctx)[0];
    if (!resolvedAttachToId) return { status: "noAction" };
    const attachableCards = targets.filter((id) =>
      legalGearHostsForEffect(id as CardInstanceId, ctx, effect.attachTo).includes(
        resolvedAttachToId,
      ),
    );
    if (attachableCards.length === 0) return { status: "noAction" };

    ops.game.setPendingChoice({
      type: "chooseCardToMove",
      chooserId: ctx.sourcePlayerId,
      effectId: "",
      payload: {
        cardIds: attachableCards as CardInstanceId[],
        resolvedAttachToId,
        boundTargets: ctx.boundTargets,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        ifEffects: [],
        elseEffects: [],
        canDecline: true,
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  if (effect.optional) {
    if (targets.length === 0) return { status: "noAction" };

    ops.game.setPendingChoice({
      type: "chooseCardToMove",
      chooserId: ctx.sourcePlayerId,
      effectId: "",
      payload: {
        cardIds: targets as CardInstanceId[],
        destination: effect.destination,
        order: effect.order,
        boundTargets: ctx.boundTargets,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        ifEffects: [],
        elseEffects: [],
        canDecline: true,
        outputBinding: effect.outputBinding,
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  if (effect.destination === "deckTop" && effect.order === "playerChoice") {
    const batches = deckOrderBatches(targets as CardInstanceId[], ctx.state);
    const first = batches[0];
    if (!first) return { status: "noAction" };
    ops.game.setPendingChoice({
      type: "chooseTarget",
      chooserId: first.ownerId,
      effectId: ctx.state.G.turnMetadata.currentTrigger?.id ?? "",
      payload: {
        type: "effectTarget",
        targetKind: "card",
        targetPurpose: "deckOrder",
        eligibleIds: first.cardIds.map(String),
        min: first.cardIds.length,
        max: first.cardIds.length,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        contextTargets: ctx.contextTargets,
        boundTargets: ctx.boundTargets,
        deckOrder: { batches, ordered: [], index: 0 },
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  if (effect.destination === "deckBottom" || effect.destination === "deckTop") {
    const ids: CardInstanceId[] = [];
    for (const id of targets) {
      if (ctx.state.G.cardIndex[id]) ids.push(id as CardInstanceId);
    }
    if (effect.destination === "deckTop") topDeckCardsSimultaneously(ids, ctx.state, ops);
    else bottomDeckCardsSimultaneously(ids, ctx.state, ops);
    return { status: "resolved" };
  }

  for (const id of targets) {
    const card = ctx.state.G.cardIndex[id];
    if (!card) continue;
    const resolvedAttachToId = effect.attachTo
      ? legalGearHostsForEffect(id as CardInstanceId, ctx, effect.attachTo)[0]
      : undefined;
    if (effect.attachTo && !resolvedAttachToId) continue;
    if (card.meta.attachedToId) {
      ops.card.detachGear(id as CardInstanceId);
    } else {
      ops.card.moveAttachedGear(id as CardInstanceId, effect.destination as CardZone);
    }
    const fromZone = card.zone;
    const cardDef = defOf(card);
    const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
    ops.zone.moveCard(id as CardInstanceId, effect.destination as CardZone, card.ownerId);
    removeFromGameIfLegendMovesToInvalidArea(ctx.state, ops, id as CardInstanceId);
    if (fromZone === "hand" && effect.destination === "trash") {
      ops.event.emit({
        type: "actionLog",
        messageKey: "effect.discard.resolved",
        params: {
          sourceCardName: sourceCard ? defOf(sourceCard).displayName : "The effect",
          discardedCardName: cardDef.displayName,
          discardedCost: cardDef.cost ?? 0,
        },
        playerId: card.ownerId,
        category: "trigger",
        cardIds: [ctx.sourceCardId as string, id],
      });
    }
    if (effect.attachTo) {
      if (resolvedAttachToId)
        ops.card.attachGear(id as CardInstanceId, resolvedAttachToId as CardInstanceId);
    }
  }
  return { status: "resolved" };
}

function handlePlayCard(
  effect: PlayCardEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  if (targets.length === 0) return { status: "resolved" };

  const attachSelection =
    effect.attachTo && "selection" in effect.attachTo ? effect.attachTo.selection : undefined;

  // A fixed optional Gear play is a yes/no decision before it is an attachment
  // decision. Preserve the already-selected Gear and ask whether to play it;
  // resolveCardToPlay will ask for the legal host only after the player accepts.
  if (
    effect.free === true &&
    effect.optional === true &&
    isDirectCardPlayTarget(effect.target) &&
    targets.length === 1
  ) {
    const cardId = targets[0] as CardInstanceId;
    const card = ctx.state.G.cardIndex[cardId as string];
    if (card && defOf(card).type === "gear") {
      const attachTo = effect.attachTo;
      const legalHosts = legalGearHostsForEffect(cardId, ctx, attachTo);
      if (legalHosts.length === 0) {
        if (effect.elseEffects && effect.elseEffects.length > 0) {
          return { status: "partial", remaining: [...effect.elseEffects] };
        }
        return { status: "resolved" };
      }
      ops.game.setPendingChoice({
        type: "chooseCardToPlay",
        chooserId: ctx.sourcePlayerId,
        effectId: "",
        payload: {
          cardIds: [cardId],
          free: true,
          attachTo,
          boundTargets: ctx.boundTargets,
          sourceCardId: ctx.sourceCardId,
          sourcePlayerId: ctx.sourcePlayerId,
          abilityIndex: ctx.abilityIndex,
          ifEffects: [],
          elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
          canDecline: true,
          onDecline: "resumeTrigger",
        },
      });
      return { status: "suspended", pendingChoice: effect };
    }
  }

  if (
    effect.free === true &&
    isDirectCardPlayTarget(effect.target) &&
    targets.length === 1 &&
    effect.attachTo &&
    attachSelection?.mode === "choose"
  ) {
    const card = ctx.state.G.cardIndex[targets[0]!];
    if (!card || defOf(card).type !== "gear") return { status: "noAction" };
    const attachTargets = legalGearHostsForEffect(
      targets[0] as CardInstanceId,
      ctx,
      effect.attachTo,
    );
    if (attachTargets.length < attachSelection.min) {
      return { status: "noAction" };
    }
    ops.game.setPendingChoice({
      type: "chooseTarget",
      chooserId: attachSelection.chooser
        ? resolveRelativePlayer(attachSelection.chooser, ctx)
        : ctx.sourcePlayerId,
      effectId: ctx.state.G.turnMetadata.currentTrigger?.id ?? "",
      payload: {
        type: "effectTarget",
        targetKind: "card",
        eligibleIds: attachTargets,
        min: attachSelection.min,
        max: attachSelection.max,
        canDecline:
          attachSelection.canDecline === true ||
          attachSelection.min === 0 ||
          effect.optional === true,
        effect,
        elseEffects: effect.elseEffects ? [...effect.elseEffects] : undefined,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        contextTargets: ctx.contextTargets,
        boundTargets: ctx.boundTargets,
        targetPurpose: "attachHost",
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  // Freeze only a unique effect host while binding context is available.
  // Each Gear's own rule is checked below and again when the choice is resolved.
  // Multiple hosts remain a player choice after the Gear is selected.
  let resolvedAttachToId: string | undefined;
  if (effect.attachTo) {
    const attachTargets = resolveTarget(effect.attachTo, ctx);
    if (attachTargets.length === 1) resolvedAttachToId = attachTargets[0];
  }

  // Auto-play a unique already-bound card when the play is not optional.
  // Optional free plays (e.g. Judy Álvarez — Nothing to Doubt) must still
  // offer a decline path so the player can choose "add to hand" instead.
  // Paid unique plays (e.g. Alt Cunningham playing a trash Program the
  // player already chose) should not re-ask "choose a card to play".
  if (isDirectCardPlayTarget(effect.target) && targets.length === 1 && !effect.optional) {
    const cardId = targets[0] as CardInstanceId;
    const card = ctx.state.G.cardIndex[cardId as string];
    // A fixed effect host must also satisfy this Gear's own host rule.
    if (card && defOf(card).type === "gear") {
      const hosts = legalGearHostsForEffect(cardId, ctx, effect.attachTo);
      if (hosts.length === 0 || (resolvedAttachToId && !hosts.includes(resolvedAttachToId))) {
        return { status: "noAction" };
      }
      if (!resolvedAttachToId && hosts.length > 1) {
        ops.game.setPendingChoice({
          type: "chooseCardToPlay",
          chooserId: ctx.sourcePlayerId,
          effectId: "",
          payload: {
            cardIds: [cardId],
            free: effect.free,
            afterResolve: effect.afterResolve,
            attachTo: effect.attachTo,
            boundTargets: ctx.boundTargets,
            sourceCardId: ctx.sourceCardId,
            sourcePlayerId: ctx.sourcePlayerId,
            abilityIndex: ctx.abilityIndex,
            ifEffects: [],
            elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
            canDecline: canDeclinePlayCard(effect),
          },
        });
        return { status: "suspended", pendingChoice: effect };
      }
      resolvedAttachToId ??= hosts[0];
    }
    const playCost = effect.free ? 0 : computeEffectiveCost(ctx.state, cardId, ctx.sourcePlayerId);
    if (!effect.free && availableEddies(ctx.state, ctx.sourcePlayerId) < playCost) {
      ops.game.setPendingChoice({
        type: "chooseCardToPlay",
        chooserId: ctx.sourcePlayerId,
        effectId: "",
        payload: {
          cardIds: [cardId],
          free: effect.free,
          afterResolve: effect.afterResolve,
          attachTo: effect.attachTo,
          resolvedAttachToId,
          boundTargets: ctx.boundTargets,
          sourceCardId: ctx.sourceCardId,
          sourcePlayerId: ctx.sourcePlayerId,
          abilityIndex: ctx.abilityIndex,
          ifEffects: [],
          elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
          canDecline: true,
        },
      });
      return { status: "suspended", pendingChoice: effect };
    }
    playSelectedCard({
      state: ctx.state,
      operations: ops,
      playerId: ctx.sourcePlayerId,
      cardId,
      free: effect.free,
      afterResolve: effect.afterResolve,
      resolvedAttachToId,
    });
    return { status: "resolved" };
  }

  // A Gear must satisfy its own attachment rule as well as this effect's restriction.
  const playableTargets = (targets as CardInstanceId[]).filter((id) => {
    const card = ctx.state.G.cardIndex[id as string];
    if (!card) return false;
    if (defOf(card).type !== "gear") return true;
    const hosts = legalGearHostsForEffect(id, ctx, effect.attachTo);
    return resolvedAttachToId ? hosts.includes(resolvedAttachToId) : hosts.length > 0;
  });
  if (playableTargets.length === 0) {
    if (effect.optional && effect.elseEffects && effect.elseEffects.length > 0) {
      return { status: "partial", remaining: [...effect.elseEffects] };
    }
    return { status: "resolved" };
  }

  ops.game.setPendingChoice({
    type: "chooseCardToPlay",
    chooserId: ctx.sourcePlayerId,
    effectId: "",
    payload: {
      cardIds: playableTargets,
      free: effect.free,
      afterResolve: effect.afterResolve,
      attachTo: effect.attachTo,
      resolvedAttachToId,
      boundTargets: ctx.boundTargets,
      sourceCardId: ctx.sourceCardId,
      sourcePlayerId: ctx.sourcePlayerId,
      abilityIndex: ctx.abilityIndex,
      ifEffects: [],
      elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
      canDecline: canDeclinePlayCard(effect),
    },
  });
  return { status: "suspended", pendingChoice: effect };
}

function legalGearHostsForEffect(
  gearId: CardInstanceId,
  ctx: ResolutionContext,
  attachTo?: TargetDSL,
): string[] {
  return listLegalGearAttachHosts(
    ctx.state,
    gearId,
    ctx.sourcePlayerId,
    attachTo ? { target: attachTo, context: ctx } : undefined,
  );
}

function handleAttachCard(
  effect: AttachCardEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  return handlePlayCard({ ...effect, effect: "playCard" }, ctx, ops);
}

function isDirectCardPlayTarget(target: TargetDSL): boolean {
  return target.selector === "bound";
}

/** 2.7 — a nested play that still costs Eddies may be declined instead of paid. */
function canDeclinePlayCard(effect: PlayCardEffect): boolean {
  return effect.optional === true || effect.free !== true;
}

function handleRemoveFromGame(
  effect: RemoveFromGameEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const targets = resolveTarget(effect.target, ctx);
  for (const id of targets) {
    removeFromGame(ctx.state, ops, id as CardInstanceId);
  }
  return { status: "resolved" };
}

function resolveStealGigTargets(effect: StealGigEffect, ctx: ResolutionContext): string[] {
  const rawTargets = resolveTarget(effect.target, ctx);
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const explicitThief = effect.source
    ? (resolveTarget(effect.source, ctx)[0] as CardInstanceId | undefined)
    : undefined;
  const thief =
    explicitThief ??
    (sourceCard?.meta.attachedToId ? sourceCard.meta.attachedToId : ctx.sourceCardId);
  const defender =
    rawTargets.length > 0 ? ctx.state.G.gigDice[rawTargets[0] as string]?.ownerId : undefined;
  return defender
    ? filterGigsByAttackerPowerCap(ctx.state, thief, defender, rawTargets)
    : rawTargets;
}

function handleStealGig(
  effect: StealGigEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  let targets = resolveStealGigTargets(effect, ctx);
  // Card-driven steals (e.g. Gorilla Arms) attribute the theft to the host
  // Unit/Legend when the source is an attached Gear, matching the direct-attack
  // path which passes `attack.attackerId` to `moveGig`. This keeps the emitted
  // `gigStolen` event's `sourceCardId` well-formed for `source.host` /
  // `source.self` / `source.card` trigger filters, so card-driven steals reach
  // gigStolen listeners (e.g. Evelyn Parker, 6th Street Recruits).
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const explicitThiefId = effect.source
    ? (resolveTarget(effect.source, ctx)[0] as CardInstanceId | undefined)
    : undefined;
  const thiefId =
    explicitThiefId ??
    (sourceCard && sourceCard.meta.attachedToId ? sourceCard.meta.attachedToId : ctx.sourceCardId);

  // Take Control reduces every steal by this Unit, including card effects.
  if (getEffectiveRules(ctx.state, thiefId).includes("stealsOneFewerGig")) {
    targets = targets.slice(0, Math.max(0, targets.length - 1));
  }
  const stolenGigs = targets.flatMap((id) => {
    const die = ctx.state.G.gigDice[id];
    return die ? [{ dieType: die.dieType, faceValue: die.faceValue }] : [];
  });

  const defenderId =
    targets.length > 0 ? ctx.state.G.gigDice[targets[0] as string]?.ownerId : undefined;
  const prevention =
    defenderId &&
    buildEffectGigStealPrevention({
      state: ctx.state,
      thiefId,
      defenderId,
      gigIds: targets as GigDieId[],
      sourcePlayerId: ctx.sourcePlayerId,
      sourceCardId: ctx.sourceCardId,
    });
  if (prevention) {
    ops.game.setPendingChoice(prevention);
    return { status: "suspended", pendingChoice: prevention };
  }
  for (const id of targets) {
    ops.gig.moveGig(id as GigDieId, ctx.sourcePlayerId, thiefId);
  }
  if (targets.length > 0) {
    const cardName = sourceCard ? defOf(sourceCard).displayName : "Unknown card";
    ops.event.emit({
      type: "actionLog",
      messageKey: "trigger.stealGig",
      params: {
        cardName,
        count: targets.length,
        stolenGigs: formatStolenGigSummary(stolenGigs),
      },
      playerId: ctx.sourcePlayerId,
      category: "trigger",
      cardIds: [ctx.sourceCardId as string],
    });
  }
  return { status: "resolved" };
}

function handleSwapGigs(
  effect: SwapGigsEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const friendlyId = resolveTarget(effect.friendly, ctx)[0] as GigDieId | undefined;
  const rivalId = resolveTarget(effect.rival, ctx)[0] as GigDieId | undefined;
  if (!friendlyId || !rivalId) return { status: "noAction" };

  const friendlyDie = ctx.state.G.gigDice[friendlyId as string];
  const rivalDie = ctx.state.G.gigDice[rivalId as string];
  if (!friendlyDie || !rivalDie) return { status: "noAction" };

  const friendlyPlayer = ctx.state.G.players[friendlyDie.ownerId as string];
  const rivalPlayer = ctx.state.G.players[rivalDie.ownerId as string];
  if (!friendlyPlayer || !rivalPlayer || friendlyDie.ownerId === rivalDie.ownerId) {
    return { status: "noAction" };
  }

  friendlyPlayer.gigArea = friendlyPlayer.gigArea.filter((id) => id !== friendlyId);
  rivalPlayer.gigArea = rivalPlayer.gigArea.filter((id) => id !== rivalId);
  friendlyPlayer.gigArea.push(rivalId);
  rivalPlayer.gigArea.push(friendlyId);
  const friendlyOwner = friendlyDie.ownerId;
  const rivalOwner = rivalDie.ownerId;
  friendlyDie.ownerId = rivalDie.ownerId;
  rivalDie.ownerId = friendlyOwner;

  for (const [dieId, fromPlayerId, playerId] of [
    [friendlyId, friendlyOwner, friendlyDie.ownerId],
    [rivalId, rivalOwner, rivalDie.ownerId],
  ] as const) {
    ops.event.emit({
      type: "gigDieMoved",
      dieId,
      from: "gigArea",
      to: "gigArea",
      fromPlayerId,
      playerId,
    });
  }
  ops.event.emit({
    type: "gigsSwapped",
    dieIds: [friendlyId, rivalId],
    dieValues: [friendlyDie.faceValue, rivalDie.faceValue],
    dieTypes: [friendlyDie.dieType, rivalDie.dieType],
    playerId: ctx.sourcePlayerId,
    fromPlayerIds: [friendlyOwner, rivalOwner],
  });
  return { status: "resolved" };
}

function handleGrantNextFightWinGigSteal(
  effect: GrantNextFightWinGigStealEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  ops.game.addActiveEffect({
    id: `e${ctx.state.G.nextEffectId}`,
    sourceCardId: ctx.sourceCardId,
    targetCardId: ctx.sourceCardId,
    kind: "nextFightWinGigSteal",
    playerId: ctx.sourcePlayerId,
    minPowerMargin: effect.minPowerMargin,
    duration: effect.duration,
    origin: "imperative",
    abilityIndex: ctx.abilityIndex,
  });
  return { status: "resolved" };
}

function handleTrashFromDeck(
  effect: TrashFromDeckEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player) {
    warnMissingPlayerState("handleTrashFromDeck", playerId, ctx);
    return { status: "resolved" };
  }
  const count = Math.min(effect.amount, player.zones.deck.length);
  const trashedIds: string[] = [];
  const trashedCardNames: string[] = [];
  for (let i = 0; i < count; i++) {
    const cardId = player.zones.deck.shift();
    if (!cardId) break;
    const card = ctx.state.G.cardIndex[cardId as string];
    if (card) {
      trashedCardNames.push(defOf(card).displayName);
    }
    ops.zone.moveCard(cardId, "trash", playerId);
    trashedIds.push(cardId as string);
  }
  // Publish the just-trashed card ids into the named binding so a later
  // effect in the same ability can read them (e.g. "Add a Unit from among
  // them to your hand."). `boundTargets` is shared across all effects in the
  // ability's ResolutionContext.
  if (effect.outputBinding) {
    ctx.boundTargets[effect.outputBinding] = trashedIds;
  }
  if (trashedIds.length > 0) {
    const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
    ops.event.emit({
      type: "actionLog",
      messageKey: "effect.trashFromDeck.resolved",
      params: {
        sourceCardName: sourceCard ? defOf(sourceCard).displayName : "Unknown card",
        trashedCount: trashedIds.length,
        trashedCardIds: privateField(trashedIds, [playerId]),
        trashedCardNames: privateField(trashedCardNames.join(", "), [playerId]),
      },
      playerId: ctx.sourcePlayerId,
      category: "effect",
      cardIds: [ctx.sourceCardId as string, ...trashedIds],
    });
  }
  return { status: "resolved" };
}

function handleSellFromDeck(
  effect: SellFromDeckEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player) {
    warnMissingPlayerState("handleSellFromDeck", playerId, ctx);
    return { status: "resolved" };
  }

  const count = Math.min(effect.amount, player.zones.deck.length);
  let soldCount = 0;
  for (let index = 0; index < count; index += 1) {
    const cardId = player.zones.deck[0];
    if (!cardId) break;
    // CR 11.12.1 no longer reveals cards sold by an effect. Both players see
    // a face-down transfer from the deck; the card's identity stays hidden.
    ops.zone.moveCard(cardId, "eddieArea", playerId);
    ops.card.setMeta(cardId, { faceDown: true, revealed: false, spent: false });
    ops.game.gainEddies(playerId, 1);
    soldCount += 1;
  }
  if (soldCount > 0) {
    // CR 11.12.2.2: only the player's Sell for Turn action consumes its limit.
    const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
    ops.event.emit({
      type: "actionLog",
      messageKey: "effect.sellFromDeck.resolved",
      params: {
        sourceCardName: sourceCard ? defOf(sourceCard).displayName : "Unknown card",
        soldCount,
      },
      playerId: ctx.sourcePlayerId,
      category: "effect",
      cardIds: [ctx.sourceCardId as string],
    });
  }

  return { status: "resolved" };
}

function handleIfYouDo(
  effect: IfYouDoEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  // When the doEffect is an optional moveCard without attachTo (e.g. "You may discard a
  // Program"), we must give the player a choice instead of auto-executing. Create a
  // chooseCardToMove pending choice that the player can accept or decline, carrying the
  // ifEffects/elseEffects for later resolution.
  const doEffect = effect.doEffect;
  if (
    doEffect.optional &&
    doEffect.effect === "moveCard" &&
    !("attachTo" in doEffect && (doEffect as any).attachTo)
  ) {
    const targets =
      "target" in doEffect && doEffect.target ? resolveTarget((doEffect as any).target, ctx) : [];
    if (targets.length === 0) {
      // No valid targets for the optional action → treat as declined.
      const remaining = effect.elseEffects ? [...effect.elseEffects] : [];
      if (remaining.length > 0) {
        return { status: "partial", remaining };
      }
      return { status: "resolved" };
    }

    ops.game.setPendingChoice({
      type: "chooseCardToMove",
      chooserId: ctx.sourcePlayerId,
      effectId: "",
      payload: {
        cardIds: targets as CardInstanceId[],
        destination: (doEffect as any).destination,
        boundTargets: ctx.boundTargets,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        ifEffects: [...effect.ifEffects],
        elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
        canDecline: true,
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  if (doEffect.optional && doEffect.effect === "defeat") {
    const targets = resolveTarget(doEffect.target, ctx);
    if (targets.length === 0) {
      const remaining = effect.elseEffects ? [...effect.elseEffects] : [];
      if (remaining.length > 0) {
        return { status: "partial", remaining };
      }
      return { status: "resolved" };
    }

    ops.game.setPendingChoice({
      type: "chooseCardToMove",
      chooserId: ctx.sourcePlayerId,
      effectId: "",
      payload: {
        cardIds: targets as CardInstanceId[],
        destination: "trash",
        boundTargets: ctx.boundTargets,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        ifEffects: [...effect.ifEffects],
        elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
        canDecline: true,
        defeat: true,
      },
    });
    return { status: "suspended", pendingChoice: effect };
  }

  if (doEffect.optional && doEffect.effect === "discardFromHand") {
    const playerId = resolveRelativePlayer(doEffect.player, ctx);
    const player = ctx.state.G.players[playerId as string];
    if (!player) return { status: "resolved" };
    const eligibleIds = discardCandidates(doEffect, ctx);
    const amount = discardAmount(doEffect, eligibleIds.length);
    // An optional fixed discard must be paid in full (Maman Brigitte FAQ).
    if (
      amount === 0 ||
      (typeof doEffect.amount === "number" && eligibleIds.length < doEffect.amount)
    ) {
      const remaining = effect.elseEffects ? [...effect.elseEffects] : [];
      if (remaining.length > 0) {
        return { status: "partial", remaining };
      }
      return { status: "resolved" };
    }

    ops.game.setPendingChoice({
      type: "chooseTarget",
      chooserId: playerId,
      effectId: "",
      payload: {
        type: "discardFromHand",
        amount,
        player: doEffect.player,
        targetKind: "card",
        eligibleIds,
        canDecline: true,
        sourceCardId: ctx.sourceCardId,
        sourcePlayerId: ctx.sourcePlayerId,
        abilityIndex: ctx.abilityIndex,
        ifEffects: completesDiscardInstruction(doEffect, eligibleIds.length)
          ? [...effect.ifEffects]
          : effect.elseEffects
            ? [...effect.elseEffects]
            : [],
        elseEffects: effect.elseEffects ? [...effect.elseEffects] : [],
        contextTargets: ctx.contextTargets,
        boundTargets: ctx.boundTargets,
      },
    });
    return { status: "resolved" };
  }

  const completesDoEffect =
    doEffect.effect !== "discardFromHand" ||
    completesDiscardInstruction(doEffect, discardCandidates(doEffect, ctx).length);
  const doResult = resolveEffect(effect.doEffect, ctx, ops);
  if (doResult.status === "resolved" && completesDoEffect) {
    if (effect.ifEffects.length > 0) {
      return { status: "partial", remaining: [...effect.ifEffects] };
    }
    return { status: "resolved" };
  }
  if (doResult.status === "noAction" || (doResult.status === "resolved" && !completesDoEffect)) {
    const remaining = effect.elseEffects ? [...effect.elseEffects] : [];
    if (remaining.length > 0) {
      return { status: "partial", remaining };
    }
    return { status: "resolved" };
  }
  if (doResult.status === "suspended") {
    // Store follow-up effects in the pending choice so the resolver can execute them.
    const pendingChoice = ctx.state.G.turnMetadata.pendingChoice;
    if (pendingChoice && pendingChoice.type === "chooseCardToMove") {
      pendingChoice.payload.ifEffects = [...effect.ifEffects];
      pendingChoice.payload.elseEffects = effect.elseEffects ? [...effect.elseEffects] : [];
    } else if (pendingChoice && pendingChoice.type === "chooseCardToPlay") {
      pendingChoice.payload.ifEffects = [...effect.ifEffects];
    } else if (
      pendingChoice &&
      pendingChoice.type === "chooseTarget" &&
      (pendingChoice.payload.type === "effectTarget" ||
        pendingChoice.payload.type === "discardFromHand")
    ) {
      pendingChoice.payload.ifEffects = completesDoEffect
        ? [...effect.ifEffects]
        : effect.elseEffects
          ? [...effect.elseEffects]
          : [];
      pendingChoice.payload.elseEffects = effect.elseEffects ? [...effect.elseEffects] : [];
    }
    return { status: "resolved" };
  }
  return doResult;
}

function handleCopyGigValue(
  effect: CopyGigValueEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const sourceIds = resolveTarget(effect.source, ctx);
  const targetIds = resolveTarget(effect.target, ctx);
  if (sourceIds.length === 0 || targetIds.length === 0) return { status: "noAction" };
  const sourceDie = ctx.state.G.gigDice[sourceIds[0]!];
  if (!sourceDie) return { status: "noAction" };
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = sourceCard ? defOf(sourceCard).displayName : "That effect";
  const sourceDieType = sourceDie.dieType.toUpperCase();
  for (const id of targetIds) {
    const targetDie = ctx.state.G.gigDice[id];
    if (!targetDie) continue;
    const previousValue = targetDie.faceValue;
    const maxVal = DIE_MAX_VALUES[targetDie.dieType];
    const targetDieType = targetDie.dieType.toUpperCase();
    const canSetValue = sourceDie.faceValue <= maxVal;
    if (canSetValue && sourceDie.faceValue !== previousValue) {
      ops.gig.setGigValue(id as GigDieId, sourceDie.faceValue, ctx.sourcePlayerId);
    }
    ops.event.emit({
      type: "actionLog",
      messageKey: canSetValue ? "trigger.copyGigValue" : "trigger.copyGigValueFailed",
      params: {
        sourceCardName,
        dieId: id,
        sourceDieType,
        sourceValue: sourceDie.faceValue,
        targetDieType,
        previousValue,
        targetMax: maxVal,
        ...(canSetValue ? { newValue: sourceDie.faceValue } : {}),
      },
      playerId: ctx.sourcePlayerId,
      category: "trigger",
      cardIds: [ctx.sourceCardId as string],
    });
  }
  return { status: "resolved" };
}

function handleForEachFriendlyGigPair(
  effect: ForEachFriendlyGigPairEffect,
  ctx: ResolutionContext,
  _ops: Operations,
): EffectHandlerResult {
  const pairCount = countFriendlyGigPairs(ctx);
  if (pairCount <= 0 || effect.effects.length === 0) return { status: "noAction" };
  const repeatedEffect = collapseRepeatedSelectableEffect(effect.effects, ctx, pairCount);
  if (repeatedEffect) {
    return { status: "partial", remaining: [repeatedEffect] };
  }
  const remaining: Effect[] = [];
  for (let i = 0; i < pairCount; i += 1) {
    remaining.push(...effect.effects);
  }
  return { status: "partial", remaining };
}

function handleCallLegend(
  effect: CallLegendEffect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  const playerId = resolveRelativePlayer(effect.player, ctx);
  const player = ctx.state.G.players[playerId as string];
  if (!player) {
    warnMissingPlayerState("handleCallLegend", playerId, ctx);
    return { status: "noAction" };
  }
  const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = sourceCard ? defOf(sourceCard).displayName : "That effect";
  const isDefending = isReactStep(ctx.state, playerId);
  if (isDefending ? player.calledLegendThisRivalTurn : player.calledLegendThisTurn) {
    ops.event.emit({
      type: "actionLog",
      messageKey: "effect.callLegend.skippedAlreadyCalled",
      params: { sourceCardName },
      playerId,
      category: "trigger",
      cardIds: [ctx.sourceCardId as string],
    });
    return { status: "noAction" };
  }

  // Cap F — player choice / optional decline is handled by the generic
  // choose-target suspension path in `resolveEffect` (the `selection` branch
  // above): when `effect.target` carries a `selection`, that path suspends
  // with a chooseTarget prompt (honoring `effect.optional` / `selection.min`
  // so the player may decline), and on resume `resolve-effect-target` swaps
  // the target for a `bound` selector holding the chosen id. So by the time
  // this handler runs, `resolveTarget` yields either:
  //   • the single auto-selected legend when no selection is present, or
  //   • the player's CHOSEN legend id (the bound selection) on resume.
  // `legendId` below is therefore always the intended legend, never a guess.
  const targets = resolveTarget(effect.target, ctx).filter((id) => {
    const card = ctx.state.G.cardIndex[id];
    return card?.meta.faceDown && card.controllerId === playerId;
  });
  const legendId = targets[0] as CardInstanceId | undefined;
  if (!legendId) return { status: "noAction" };
  const legend = ctx.state.G.cardIndex[legendId as string];
  const legendName = legend ? defOf(legend).displayName : "a Legend";

  ops.card.setMeta(legendId, { faceDown: false });
  if (isDefending) {
    ops.game.markCalledLegendThisRivalTurn(playerId);
  } else {
    ops.game.markCalledLegendThisTurn(playerId);
  }
  ops.event.emit({
    type: "actionLog",
    messageKey: effect.free ? "effect.callLegend.free" : "move.callLegend",
    params: effect.free ? { sourceCardName, legendName } : { legendName },
    playerId,
    category: "trigger",
    cardIds: [ctx.sourceCardId as string, legendId as string],
  });
  ops.event.emit({
    type: "legendFlipped",
    cardId: legendId,
    playerId,
  });
  ops.event.emit({
    type: "legendCalled",
    cardId: legendId,
    playerId,
  });

  return { status: "resolved" };
}

function collapseRepeatedSelectableEffect(
  effects: readonly Effect[],
  ctx: ResolutionContext,
  pairCount: number,
): Effect | null {
  if (effects.length !== 1) return null;
  const effect = effects[0]!;
  if (!("target" in effect) || !effect.target) return null;
  const target = effect.target as TargetDSL;
  if (target.selector !== "card" && target.selector !== "gig") return null;
  if (target.selection?.mode !== "choose") return null;

  const maxTargets = Math.min(pairCount, resolveTarget(target, ctx).length);
  if (maxTargets <= 0) return null;
  return {
    ...effect,
    target: {
      ...target,
      selection: {
        ...target.selection,
        min: maxTargets,
        max: maxTargets,
      },
    },
  } as Effect;
}

function handleDelayed(
  effect: DelayedEffect,
  ctx: ResolutionContext,
  _ops: Operations,
): EffectHandlerResult {
  // Snapshot resolved bound targets so they survive until the delayed timing.
  const resolvedBindings: Record<string, string[]> = {};
  if (ctx.boundTargets) {
    for (const [key, ids] of Object.entries(ctx.boundTargets)) {
      resolvedBindings[key] = [...ids];
    }
  }
  _ops.game.addBagEntry({
    // Deterministic id: sourceCardId + the engine's monotonic stateID
    // (bumped once per processed command). The bag length disambiguates the
    // rare case where the same source schedules >1 delayed effect within a
    // single command resolution.
    id: `delayed-${ctx.sourceCardId}-${ctx.state.ctx.stateID}-${ctx.state.G.effectBag.length}`,
    sourceCardId: ctx.sourceCardId,
    sourcePlayerId: ctx.sourcePlayerId,
    effectIndex: -1,
    abilityText: "delayed",
    suspended: false,
    delayedTiming: effect.timing,
    delayedEffects: effect.effects,
    resolvedBindings,
  });
  return { status: "resolved" };
}

/**
 * Strictly typed against `Effect["effect"]` so adding a new effect kind to
 * the union without registering a handler fails compile (TS error: missing
 * property). Each handler is correspondingly typed against the matching
 * effect variant via `Extract`.
 */
type EffectHandlerRegistry = {
  [K in Effect["effect"]]: EffectHandler<Extract<Effect, { effect: K }>>;
};

export const effectHandlers: EffectHandlerRegistry = {
  defeat: handleDefeat,
  spend: handleSpend,
  returnToHand: handleReturnToHand,
  draw: handleDraw,
  revealTopCardAndModifyPowerByCost: handleRevealTopCardAndModifyPowerByCost,
  modifyGig: handleModifyGig,
  adjustGig: handleAdjustGig,
  modifyPower: handleModifyPower,
  multiplyPower: handleMultiplyPower,
  grantRule: handleGrantRule,
  grantFightWinAgainst: handleGrantFightWinAgainst,
  grantNextFriendlyFightLossDefeat: handleGrantNextFriendlyFightLossDefeat,
  grantRivalGoSoloCostIncrease: handleGrantRivalGoSoloCostIncrease,
  ready: handleReady,
  readyEddies: handleReadyEddies,
  lookAt: handleLookAt,
  scry: handleScry,
  searchDeck: handleSearchDeck,
  rivalRevealChoice: handleRivalRevealChoice,
  discardFromHand: handleDiscardFromHand,
  moveCard: handleMoveCard,
  playCard: handlePlayCard,
  attachCard: handleAttachCard,
  removeFromGame: handleRemoveFromGame,
  stealGig: handleStealGig,
  swapGigs: handleSwapGigs,
  grantNextFightWinGigSteal: handleGrantNextFightWinGigSteal,
  trashFromDeck: handleTrashFromDeck,
  sellFromDeck: handleSellFromDeck,
  ifYouDo: handleIfYouDo,
  delayed: handleDelayed,
  defeatAtEndOfTurnIfAttacks: handleDefeatAtEndOfTurnIfAttacks,
  preventNextRivalFightDefeat: handlePreventNextRivalFightDefeat,
  copyGigValue: handleCopyGigValue,
  forEachFriendlyGigPair: handleForEachFriendlyGigPair,
  callLegend: handleCallLegend,
  grantCostModifier: handleGrantCostModifier,
  rerollGig: handleRerollGig,
  revealTopCardType: handleRevealTopCardType,
  chooseEffect: handleChooseEffect,
};

export function resolveEffect(
  effect: Effect,
  ctx: ResolutionContext,
  ops: Operations,
): EffectHandlerResult {
  let autoTargetFeedback:
    | { targetIds: string[]; chooserId: PlayerId; details: EffectTargetActionLogDetails }
    | undefined;
  if (effect.effect === "callLegend") {
    const playerId = resolveRelativePlayer(effect.player, ctx);
    const player = ctx.state.G.players[playerId as string];
    if (!player) {
      warnMissingPlayerState("resolveEffect.callLegend", playerId, ctx);
      return { status: "noAction" };
    }
    const isDefending = isReactStep(ctx.state, playerId);
    if (isDefending ? player.calledLegendThisRivalTurn : player.calledLegendThisTurn) {
      const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
      const sourceCardName = sourceCard ? defOf(sourceCard).displayName : "That effect";
      ops.event.emit({
        type: "actionLog",
        messageKey: "effect.callLegend.skippedAlreadyCalled",
        params: { sourceCardName },
        playerId,
        category: "trigger",
        cardIds: [ctx.sourceCardId as string],
      });
      return { status: "noAction" };
    }
  }

  if ("target" in effect && effect.target) {
    const target = effect.target as TargetDSL;
    const selection =
      target.selector === "card" ||
      target.selector === "gig" ||
      target.selector === "bound" ||
      target.selector === "context"
        ? target.selection
        : undefined;
    if (selection) {
      const targets = resolveTarget(target, ctx);
      const { min, max } = selection;
      if (targets.length < min) {
        const sourceCard = ctx.state.G.cardIndex[ctx.sourceCardId as string];
        ops.event.emit({
          type: "actionLog",
          messageKey: "effect.insufficientTargets",
          params: {
            sourceCardName: sourceCard ? defOf(sourceCard).displayName : "Unknown card",
            effectName: effectLogName(effect),
            requiredCount: min,
            availableCount: targets.length,
          },
          playerId: ctx.sourcePlayerId,
          category: "effect",
          cardIds: [ctx.sourceCardId as string],
        });
        return { status: "noAction" };
      }
      const chooserId = selection.chooser
        ? resolveRelativePlayer(selection.chooser, ctx)
        : ctx.sourcePlayerId;
      const autoSelectSingle =
        selection.autoSelectSingle === true &&
        targets.length === 1 &&
        min === 1 &&
        max === 1 &&
        selection.canDecline !== true &&
        effect.optional !== true;
      if (autoSelectSingle) {
        const details = buildEffectTargetActionLogDetails(
          ctx.state,
          ctx.sourceCardId,
          targets,
          chooserId,
        );
        const effectTargets = classifyEffectTargets(ctx.state, targets);
        if (effectTargets.length > 0) {
          ops.event.emit({
            type: "effectTargeted",
            sourceCardId: ctx.sourceCardId,
            targets: effectTargets,
            playerId: chooserId,
          });
        }
        autoTargetFeedback = { targetIds: targets, chooserId, details };
      } else {
        ops.game.setPendingChoice({
          type: "chooseTarget",
          chooserId,
          effectId: ctx.state.G.turnMetadata.currentTrigger?.id ?? "",
          payload: {
            type: "effectTarget",
            targetKind:
              target.selector === "gig" ||
              (target.selector === "context" &&
                targets.some((id) => ctx.state.G.gigDice[id] !== undefined))
                ? "gig"
                : "card",
            eligibleIds: targets,
            min,
            max,
            canDecline: selection.canDecline === true || min === 0 || effect.optional === true,
            effect,
            sourceCardId: ctx.sourceCardId,
            sourcePlayerId: ctx.sourcePlayerId,
            abilityIndex: ctx.abilityIndex,
            contextTargets: ctx.contextTargets,
            boundTargets: ctx.boundTargets,
            ...(effect.effect === "attachCard" && effect.attachTo === target
              ? { targetPurpose: "attachHost" as const }
              : {}),
          },
        });
        return { status: "suspended", pendingChoice: effect };
      }
    }
  }

  // `EffectHandlerRegistry` is exhaustive against `Effect["effect"]`, so the
  // lookup is statically guaranteed to find a handler. The cast widens the
  // registry's per-variant `EffectHandler<Extract<…>>` to a uniform shape
  // accepting any `Effect`.
  const handler = effectHandlers[effect.effect] as EffectHandler<Effect>;
  const eventsBefore = ops.event.getEmittedEvents().length;
  const result = handler(effect, ctx, ops);
  if (autoTargetFeedback) {
    const targetLog = buildTargetResolvedActionLog(
      effect,
      autoTargetFeedback.details,
      ops.event.getEmittedEvents().slice(eventsBefore),
      autoTargetFeedback.targetIds,
    );
    ops.event.emit({
      type: "actionLog",
      messageKey: targetLog.messageKey,
      params: targetLog.params,
      playerId: autoTargetFeedback.chooserId,
      category: "trigger",
      cardIds: autoTargetFeedback.details.cardIds,
    });
  }
  return result;
}
