import type {
  ModifyPowerEffect,
  MultiplyPowerEffect,
  GrantRuleEffect,
  RuleModifier,
  StructuredCardDefinition,
  CardDefinition,
} from "@tcg/cyberpunk-types";
import type { MatchState, ActiveEffect, CardCatalog } from "../types/match-state.ts";
import type { PlayerId, CardInstanceId, GigDieId } from "../types/branded.ts";
import {
  resolveTarget,
  evaluateCondition,
  resolveNumericValue,
  type ResolutionContext,
} from "../effects/target-resolver.ts";
import { defOf, hasEffectiveCardType } from "../state/lookups.ts";
import { getDefinition } from "../state/card-registry.ts";

export function recomputeActiveEffects(state: MatchState): void {
  const G = state.G;

  for (const effect of G.activeEffects) {
    if (effect.origin !== "imperative" || effect.kind !== "powerModifier") continue;
    const formula = effect.powerModifierFormula;
    if (!formula) continue;
    effect.powerModifier = resolveNumericValue(formula.value, {
      state,
      sourceCardId: effect.sourceCardId,
      sourcePlayerId: formula.sourcePlayerId,
      abilityIndex: effect.abilityIndex,
      contextTargets: formula.contextTargets,
      boundTargets: formula.boundTargets,
    });
  }

  // Collect all active source cards from field + legendArea.
  const sourceCandidates: (typeof G.cardIndex)[string][] = [];
  for (const player of Object.values(G.players)) {
    if (!player) continue;
    for (const zone of ["field", "legendArea"] as const) {
      for (const cardId of player.zones[zone] ?? []) {
        const card = G.cardIndex[cardId as string];
        if (!card) continue;
        // Face-down legends are not yet called — their abilities are inactive.
        if (defOf(card).type === "legend" && card.meta.faceDown) continue;
        sourceCandidates.push(card);
      }
    }
  }

  // Fixed-point iteration — repeat until the static effect set stabilises.
  // This handles conditions that depend on computed power (e.g. "units with 7+ power get +2").
  //
  // Each pass computes new static entries into a scratch array while G.activeEffects
  // (containing imperative + the *previous* pass's static) stays unchanged for the
  // duration of the pass. This means getEffectivePower sees a consistent snapshot
  // throughout every pass, eliminating order-dependency in power-threshold conditions.
  //
  // Termination uses a content signature (sorted kind:source:target:value tuples)
  // rather than just entry count, so changes in target sets or modifier values
  // without a count change are still detected.
  const MAX_PASSES = 5;
  let prevSignature = "";

  // Strip stale static entries so pass 1 evaluates against baseline power values.
  G.activeEffects = G.activeEffects.filter((e) => e.origin === "imperative");

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const scratchStatic: ActiveEffect[] = [];

    for (const sourceCard of sourceCandidates) {
      const def = defOf(sourceCard) as StructuredCardDefinition;
      if (!def.abilities?.length) continue;

      for (let abilityIndex = 0; abilityIndex < def.abilities.length; abilityIndex++) {
        const ability = def.abilities[abilityIndex]!;
        if (ability.kind !== "static") continue;

        const ctx: ResolutionContext = {
          state,
          sourceCardId: sourceCard.instanceId,
          sourcePlayerId: sourceCard.controllerId,
          abilityIndex,
          contextTargets: {},
          boundTargets: {},
        };

        // Evaluate ability-level conditions, deferring "attacking" to per-target check.
        const abilityConditionsOk =
          !ability.conditions?.length ||
          ability.conditions.every((cond) => {
            if (cond.condition === "attacking" || cond.condition === "fightKind") return true;
            return evaluateCondition(cond, ctx);
          });
        if (!abilityConditionsOk) continue;

        for (const rawEffect of ability.effects) {
          if (rawEffect.effect === "grantCostModifier") {
            const abilityConditionsOkForCost =
              !ability.conditions?.length ||
              ability.conditions.every((cond) => evaluateCondition(cond, ctx));
            const effectConditionsOkForCost =
              !rawEffect.conditions?.length ||
              rawEffect.conditions.every((cond) => evaluateCondition(cond, ctx));
            if (!abilityConditionsOkForCost || !effectConditionsOkForCost) continue;
            if (ability.limits?.includes("firstTimeEachTurn")) {
              const fired = G.turnMetadata.abilityFiredThisTurn.some(
                (entry) =>
                  entry.cardId === sourceCard.instanceId && entry.abilityIndex === abilityIndex,
              );
              const previouslyPlayed =
                !G.turnMetadata.legacyFirstTimeLimitsUntilNextTurn &&
                G.turnMetadata.firstTimeEventsThisTurn.some(({ event, card }) => {
                  if (
                    event.type !== "cardPlayed" ||
                    event.playerId !== sourceCard.controllerId ||
                    !card
                  )
                    return false;
                  const historicalState: MatchState = {
                    ...state,
                    G: { ...G, cardIndex: { ...G.cardIndex, [card.instanceId]: card } },
                  };
                  return resolveTarget(rawEffect.appliesTo, {
                    state: historicalState,
                    sourceCardId: card.instanceId,
                    sourcePlayerId: event.playerId,
                    abilityIndex: -1,
                    contextTargets: {},
                    boundTargets: {},
                  }).includes(card.instanceId);
                });
              if (fired || previouslyPlayed) continue;
            }
            const costEffect = rawEffect as import("@tcg/cyberpunk-types").GrantCostModifierEffect;
            scratchStatic.push({
              id: `static-${sourceCard.instanceId as string}-cost-${scratchStatic.length}`,
              sourceCardId: sourceCard.instanceId,
              targetCardId: sourceCard.instanceId,
              kind: "costModifier",
              costModifier: costEffect.modifier,
              appliesTo: costEffect.appliesTo,
              playerId: sourceCard.controllerId,
              duration: "continuous",
              origin: "static",
              abilityIndex,
            });
            continue;
          }
          if (
            rawEffect.effect !== "modifyPower" &&
            rawEffect.effect !== "multiplyPower" &&
            rawEffect.effect !== "grantRule" &&
            rawEffect.effect !== "grantFightWinAgainst" &&
            rawEffect.effect !== "grantRivalGoSoloCostIncrease"
          )
            continue;

          // Evaluate effect-level conditions, deferring "attacking" and "fightKind" to per-target check.
          const effectConditions = rawEffect.conditions;
          const effectConditionsOk =
            !effectConditions?.length ||
            effectConditions.every((cond) => {
              if (cond.condition === "attacking" || cond.condition === "fightKind") return true;
              return evaluateCondition(cond, ctx);
            });
          if (!effectConditionsOk) continue;

          const targets = resolveTarget(rawEffect.target, ctx);

          const hasAttackingCond =
            ability.conditions?.some(
              (c) => c.condition === "attacking" || c.condition === "fightKind",
            ) ||
            rawEffect.conditions?.some(
              (c) => c.condition === "attacking" || c.condition === "fightKind",
            );

          for (const targetId of targets) {
            // Per-target: evaluate the "attacking" and "fightKind" conditions specifically for this target.
            if (hasAttackingCond) {
              const attack = G.attackState;
              if (!attack) continue;
              const isAttacker = (attack.attackerId as string) === targetId;
              const isDefender = (attack.defenderId as string) === targetId;
              const attackingConds = [
                ...(ability.conditions ?? []),
                ...(rawEffect.conditions ?? []),
              ].filter((c) => c.condition === "attacking");
              if (attackingConds.length > 0 && !isAttacker) continue;
              if (!isAttacker && !isDefender) continue;

              const fightKindConds = [
                ...(ability.conditions ?? []),
                ...(rawEffect.conditions ?? []),
              ].filter((c) => c.condition === "fightKind");
              const allFightKindOk = fightKindConds.every((fkc) => evaluateCondition(fkc, ctx));
              if (!allFightKindOk) continue;
            }

            if (rawEffect.effect === "modifyPower") {
              const modEffect = rawEffect as ModifyPowerEffect;
              const value = resolveNumericValue(modEffect.value, ctx);
              scratchStatic.push({
                id: `static-${sourceCard.instanceId as string}-${targetId}-${scratchStatic.length}`,
                sourceCardId: sourceCard.instanceId,
                targetCardId: targetId as CardInstanceId,
                kind: "powerModifier",
                powerModifier: value,
                duration: "continuous",
                origin: "static",
                abilityIndex,
              });
            } else if (rawEffect.effect === "multiplyPower") {
              const mulEffect = rawEffect as MultiplyPowerEffect;
              scratchStatic.push({
                id: `static-${sourceCard.instanceId as string}-${targetId}-${scratchStatic.length}`,
                sourceCardId: sourceCard.instanceId,
                targetCardId: targetId as CardInstanceId,
                kind: "powerMultiplier",
                powerMultiplier: mulEffect.multiplier,
                duration: "continuous",
                origin: "static",
                abilityIndex,
              });
            } else if (rawEffect.effect === "grantRule") {
              const ruleEffect = rawEffect as GrantRuleEffect;
              scratchStatic.push({
                id: `static-${sourceCard.instanceId as string}-${targetId}-${scratchStatic.length}`,
                sourceCardId: sourceCard.instanceId,
                targetCardId: targetId as CardInstanceId,
                kind: "grantRule",
                rule: ruleEffect.rule,
                duration: "continuous",
                origin: "static",
                abilityIndex,
              });
            } else if (rawEffect.effect === "grantFightWinAgainst") {
              const winEffect =
                rawEffect as import("@tcg/cyberpunk-types").GrantFightWinAgainstEffect;
              scratchStatic.push({
                id: `static-${sourceCard.instanceId as string}-${targetId}-${scratchStatic.length}`,
                sourceCardId: sourceCard.instanceId,
                targetCardId: targetId as CardInstanceId,
                kind: "winsFightsAgainst",
                winsFightsAgainst: { classifications: winEffect.classifications },
                duration: "continuous",
                origin: "static",
                abilityIndex,
              });
            } else if (rawEffect.effect === "grantRivalGoSoloCostIncrease") {
              const costEffect =
                rawEffect as import("@tcg/cyberpunk-types").GrantRivalGoSoloCostIncreaseEffect;
              scratchStatic.push({
                id: `static-${sourceCard.instanceId as string}-${targetId}-${scratchStatic.length}`,
                sourceCardId: sourceCard.instanceId,
                targetCardId: targetId as CardInstanceId,
                kind: "rivalGoSoloCostIncrease",
                playerId: sourceCard.controllerId,
                amount: costEffect.amount,
                duration: "continuous",
                origin: "static",
                abilityIndex,
              });
            }
          }
        }
      }
    }

    // Stable content signature: sorted tuples of kind + source + target + value/rule.
    // Sorting makes the check order-independent; including the modifier value catches
    // cases where targets change without the entry count changing.
    const newSignature = scratchStatic
      .map(
        (e) =>
          `${e.kind}:${e.sourceCardId as string}:${e.targetCardId as string}:${e.powerModifier ?? e.powerMultiplier ?? e.rule ?? ""}`,
      )
      .sort()
      .join("|");

    // Swap: replace static entries with this pass's results so the next pass
    // evaluates against a fresh, internally-consistent snapshot.
    G.activeEffects = [
      ...G.activeEffects.filter((e) => e.origin === "imperative"),
      ...scratchStatic,
    ];

    if (newSignature === prevSignature) break; // fixed point reached
    prevSignature = newSignature;
  }
}

export function getEffectivePower(state: MatchState, cardId: string): number {
  return getEffectivePowerWithResolver(state, cardId, getDefinition);
}

/**
 * Catalog-explicit effective-power lookup for state projection and other pure
 * boundaries that must not depend on which engine most recently initialized
 * the process-global registry.
 */
export function getEffectivePowerFromCatalog(
  state: MatchState,
  cardId: string,
  catalog: CardCatalog,
): number {
  return getEffectivePowerWithResolver(state, cardId, (definitionId) => {
    const definition = catalog.get(definitionId);
    if (!definition) {
      throw new Error(`Card definition not found in catalog: ${definitionId}`);
    }
    return definition;
  });
}

function getEffectivePowerWithResolver(
  state: MatchState,
  cardId: string,
  resolveDefinition: (definitionId: string) => CardDefinition,
): number {
  const card = state.G.cardIndex[cardId];
  if (!card) return 0;

  const cardDef = resolveDefinition(card.definitionId);
  const basePower = cardDef.power ?? 0;
  const permanentMod = card.meta.powerModifier;

  const gearPower = card.meta.attachedGearIds.reduce((sum, gearId) => {
    const gear = state.G.cardIndex[gearId as string];
    if (!gear || (gear.meta.attachedToId as string) !== cardId) {
      return sum;
    }
    if (gear.zone !== card.zone && !(cardDef.type === "legend" && gear.zone === "field")) {
      return sum;
    }
    const gearDef = resolveDefinition(gear.definitionId);
    return sum + (gearDef.power ?? 0);
  }, 0);

  const activeEffectMod = state.G.activeEffects
    .filter((e) => (e.targetCardId as string) === cardId && e.kind === "powerModifier")
    .filter((e) => imperativePowerEffectApplies(state, cardId, e))
    .reduce((sum, e) => sum + (e.powerModifier ?? 0), 0);

  const activeEffectMul = state.G.activeEffects
    .filter((e) => (e.targetCardId as string) === cardId && e.kind === "powerMultiplier")
    .reduce((mul, e) => mul * (e.powerMultiplier ?? 1), 1);

  const preMul = basePower + permanentMod + gearPower + activeEffectMod;
  const totalMul = (card.meta.powerMultiplier ?? 1) * activeEffectMul;
  const postMul = preMul * totalMul;

  return Math.max(postMul, 0);
}

export function getEffectiveRules(state: MatchState, cardId: string): RuleModifier[] {
  const card = state.G.cardIndex[cardId];
  if (!card) return [];

  const cardDef = defOf(card);
  const intrinsic: RuleModifier[] = cardDef.keywords as RuleModifier[];
  const granted = state.G.activeEffects
    .filter((e) => (e.targetCardId as string) === cardId && e.kind === "grantRule")
    .map((e) => e.rule!)
    .filter(Boolean);

  // Propagate keyword abilities from attached gear to the host
  const gearKeywords: RuleModifier[] = card.meta.attachedGearIds.reduce((keywords, gearId) => {
    const gearCard = state.G.cardIndex[gearId as string];
    if (
      !gearCard ||
      (gearCard.meta.attachedToId as string) !== cardId ||
      (gearCard.zone !== card.zone && !(cardDef.type === "legend" && gearCard.zone === "field"))
    ) {
      return keywords;
    }

    for (const ability of (defOf(gearCard) as any).abilities ?? []) {
      if (ability.kind === "keyword" && ability.source?.selector === "host") {
        keywords.push(ability.keyword as RuleModifier);
      }
    }

    return keywords;
  }, [] as RuleModifier[]);

  return [...new Set([...intrinsic, ...granted, ...gearKeywords])];
}

export function consumeRuleUse(state: MatchState, cardId: string, rule: RuleModifier): void {
  const effect = state.G.activeEffects.find(
    (candidate) =>
      candidate.origin === "imperative" &&
      candidate.kind === "grantRule" &&
      candidate.rule === rule &&
      (candidate.targetCardId as string) === cardId &&
      candidate.remainingUses !== undefined,
  );
  if (!effect || effect.remainingUses === undefined) return;
  effect.remainingUses -= 1;
  if (effect.remainingUses <= 0) {
    state.G.activeEffects = state.G.activeEffects.filter((candidate) => candidate.id !== effect.id);
  }
}

export function getEffectiveKeywords(state: MatchState, cardId: string): string[] {
  return getEffectiveRules(state, cardId).filter(isKeywordRule);
}

export function isReadyFieldBlocker(state: MatchState, cardId: string): boolean {
  const card = state.G.cardIndex[cardId];
  if (!card || card.zone !== "field" || card.meta.spent) return false;

  const definition = defOf(card);
  const isFieldUnit = definition.type === "unit" || definition.keywords.includes("goSolo");
  return isFieldUnit && getEffectiveRules(state, cardId).includes("blocker");
}

export function markDefeatAtEndOfTurnIfAttacked(state: MatchState, cardId: CardInstanceId): void {
  for (const effect of state.G.activeEffects) {
    if (
      effect.kind === "defeatAtEndOfTurnIfAttacked" &&
      (effect.targetCardId as string) === (cardId as string)
    ) {
      effect.triggered = true;
    }
  }
}

export function getStreetCredForPlayer(state: MatchState, playerId: PlayerId): number {
  const player = state.G.players[playerId as string];
  if (!player) return 0;

  return player.gigArea.reduce((sum, dieId) => {
    const die = state.G.gigDice[dieId as string];
    return sum + (die?.faceValue ?? 0);
  }, 0);
}

export function getGigCount(state: MatchState, playerId: PlayerId): number {
  const player = state.G.players[playerId as string];
  if (!player) return 0;
  return player.gigArea.length;
}

export function listSacrificialAttachedGear(state: MatchState, hostId: string): CardInstanceId[] {
  const host = state.G.cardIndex[hostId];
  if (!host) return [];
  const gearIds: CardInstanceId[] = [];
  for (const gearId of host.meta.attachedGearIds) {
    if (getEffectiveRules(state, gearId as string).includes("sacrificeInsteadOfHostDefeat")) {
      gearIds.push(gearId as CardInstanceId);
    }
  }
  return gearIds;
}

export function findSacrificialAttachedGear(
  state: MatchState,
  hostId: string,
): CardInstanceId | null {
  return listSacrificialAttachedGear(state, hostId)[0] ?? null;
}

/** Jackie Welles — Mama's Favorite: optional 1 €$ replacement of a friendly Unit's defeat. */
export function findFriendlyDefeatRedirect(
  state: MatchState,
  hostId: string,
  skipIds: ReadonlySet<string> = new Set(),
): CardInstanceId | null {
  const host = state.G.cardIndex[hostId];
  if (!host) return null;
  if (!hasEffectiveCardType(host, "unit")) return null;
  const controllerId = host.controllerId;
  const player = state.G.players[controllerId as string];
  if (!player) return null;
  for (const zone of ["field", "legendArea"] as const) {
    for (const cardId of player.zones[zone] ?? []) {
      if (skipIds.has(cardId as string)) continue;
      const card = state.G.cardIndex[cardId as string];
      if (!card || card.meta.faceDown) continue;
      if (getEffectiveRules(state, cardId as string).includes("redirectFriendlyDefeatToSelf")) {
        return cardId as CardInstanceId;
      }
    }
  }
  return null;
}

export function playerHasCallLegendFree(state: MatchState, playerId: PlayerId): boolean {
  const player = state.G.players[playerId as string];
  if (!player) return false;
  for (const zone of ["field", "legendArea"] as const) {
    for (const cardId of player.zones[zone] ?? []) {
      if (getEffectiveRules(state, cardId as string).includes("callLegendFree")) {
        return true;
      }
    }
  }
  return false;
}

export function defenderRestrictsStealAbovePower(
  state: MatchState,
  defenderPlayerId: PlayerId,
): boolean {
  return state.G.activeEffects.some(
    (effect) =>
      effect.kind === "grantRule" &&
      effect.rule === "cantStealGigAbovePower" &&
      state.G.cardIndex[effect.sourceCardId as string]?.controllerId === defenderPlayerId,
  );
}

export function filterGigsByAttackerPowerCap(
  state: MatchState,
  thiefId: CardInstanceId,
  defenderPlayerId: PlayerId,
  gigIds: readonly string[],
): GigDieId[] {
  const restrictAbove = defenderRestrictsStealAbovePower(state, defenderPlayerId);
  const restrictBelowForLegends = state.G.activeEffects.some(
    (effect) =>
      effect.kind === "grantRule" &&
      effect.rule === "cantStealGigBelowPower" &&
      state.G.cardIndex[effect.sourceCardId as string]?.controllerId === defenderPlayerId,
  );
  if (!restrictAbove && !restrictBelowForLegends) return [...gigIds] as GigDieId[];
  const power = getEffectivePower(state, thiefId as string);
  const thief = state.G.cardIndex[thiefId as string];
  const thiefIsLegend = thief ? defOf(thief).type === "legend" : false;
  return gigIds.filter((id) => {
    const die = state.G.gigDice[id];
    return Boolean(
      die &&
      (!restrictAbove || die.faceValue <= power) &&
      (!restrictBelowForLegends || !thiefIsLegend || die.faceValue >= power),
    );
  }) as GigDieId[];
}

function isKeywordRule(rule: RuleModifier): boolean {
  return rule === "blocker" || rule === "goSolo" || rule === "adrenaline" || rule === "quick";
}

/**
 * Honors fight-participation conditions (`attacking`, `fightKind`) stored on an
 * imperative power-modifier effect when summing effective power. The static-effects
 * pass already evaluates these for continuous abilities; this mirrors that for
 * one-shot (played) power buffs so a card like "has +X power while fighting rival
 * Units this turn" only applies during a fight, not while idle or direct-attacking.
 */
function imperativePowerEffectApplies(
  state: MatchState,
  cardId: string,
  effect: ActiveEffect,
): boolean {
  const conditions = effect.conditions ?? [];
  if (conditions.length === 0) return true;
  const attack = state.G.attackState;

  for (const condition of conditions) {
    if (condition.condition === "attacking") {
      if (!attack || (attack.attackerId as string) !== cardId) return false;
    } else if (condition.condition === "fightKind") {
      if (!attack) return false;
      const isParticipant =
        (attack.attackerId as string) === cardId || (attack.defenderId as string) === cardId;
      if (!isParticipant) return false;
      if (condition.kind && attack.kind !== condition.kind) return false;
      if (condition.kind === "fight" && attack.step !== "fight" && attack.step !== "fightResult")
        return false;
      if (condition.kind === "direct" && attack.step !== "steal") return false;
    }
  }
  return true;
}
