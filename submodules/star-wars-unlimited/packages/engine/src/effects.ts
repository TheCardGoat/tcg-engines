import { dealDamage, healDamage } from "./damage.ts";
import { allCards } from "@tcg/star-wars-unlimited-cards";
import type { SwuComparison, SwuCondition, SwuEffect } from "@tcg/star-wars-unlimited-types";
import { readyCard, exhaustCard, spendResources } from "./costs.ts";
import { drawCards, checkBases } from "./phases.ts";
import { enqueue } from "./resolution.ts";
import { resolveAttack, legalDefenders, substituteAttacker } from "./combat.ts";
import {
  deckCards,
  effectiveKeywords,
  keywordValue,
  randomIndex,
  placeInDeck,
  activeTitle,
  activeAspects,
  addCardToState,
  changeController,
  baseFor,
  constantConditionMet,
  unitRuleActive,
  isUnitInPlay,
  getDefinition,
  canBeHealed,
  effectiveHp,
  effectivePower,
  effectiveTraits,
  logMove,
  moveCardToZone,
  opponentOf,
} from "./state.ts";
import { scanResources } from "./resources.ts";
import { inspectCards, guessCost } from "./inspection.ts";
import { selectCards, selectUpgrades, chooseUpgrade } from "./selections.ts";
import { resolveTarget, type ResolutionContext } from "./targets.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

function targetLabel(card: RuntimeCard): string {
  return card.instanceId;
}

export function conditionMet(condition: SwuCondition, context: ResolutionContext): boolean {
  switch (condition.type) {
    case "always":
      return true;
    case "attackDefender": {
      const defenderId = context.choices?.defender;
      const defender = defenderId ? context.state.cards[defenderId] : undefined;
      if (!defender) return false;
      return (
        (condition.damaged === undefined ||
          (defender.damage > 0 && defender.zone !== "base") === condition.damaged) &&
        (condition.exhausted === undefined || defender.exhausted === condition.exhausted) &&
        (condition.playedThisPhase === undefined ||
          defender.playedThisPhase === condition.playedThisPhase)
      );
    }
    case "cardsInHand": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
      const count = Object.values(context.state.cards).filter(
        (card) => card.controller === playerId && card.zone === "hand",
      ).length;
      return compare(count, condition.comparison);
    }
    case "baseDamage": {
      if (condition.controller === "any")
        return Object.values(context.state.players).some((p) =>
          compare(baseFor(context.state, p.id)?.damage ?? 0, condition.comparison),
        );
      const playerId =
        condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
      const base = baseFor(context.state, playerId);
      return compare(base?.damage ?? 0, condition.comparison);
    }
    case "controlsAspect":
      return Object.values(context.state.cards).some((card) => {
        const controller =
          condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
        return (
          card.controller === controller &&
          isUnitInPlay(context.state, card) &&
          activeAspects(context.state, card).includes(condition.aspect)
        );
      });
    case "controlsTrait":
      return compare(
        Object.values(context.state.cards).filter((card) => {
          const controller =
            condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
          return (
            card.controller === controller &&
            (!condition.excludeSelf || card.instanceId !== context.sourceId) &&
            card.zone.endsWith("Arena") &&
            effectiveTraits(context.state, card).some(
              (trait) => trait.toLowerCase() === condition.trait.toLowerCase(),
            )
          );
        }).length,
        condition.comparison ?? { operator: "gte", value: 1 },
      );
    case "playedOnSelf": {
      const id = context.choices?.entered ?? "";
      return (
        context.state.cards[id]?.controller === context.playerId &&
        context.state.cards[context.sourceId].upgrades.includes(id)
      );
    }
    case "damagedDefender":
      return context.choices?.damagedDefender === "true";
    case "defenderDefeated":
      return context.choices?.defenderDefeated === "true";
    case "enemyWithWeaknessDefeated":
      return (
        context.choices?.defeatedController === opponentOf(context.playerId) &&
        context.choices?.hadWeakness === "true"
      );
    case "controlsMoreUnits":
    case "sourceInArena":
    case "gaveToken":
    case "anotherEntered":
      return constantConditionMet(context.state, context.state.cards[context.sourceId], condition);
    case "defendingCostsMore": {
      const attacker = context.state.cards[context.choices?.attacker ?? ""];
      const defender = context.state.cards[context.choices?.defender ?? ""];
      return (
        !!attacker &&
        !!defender &&
        isUnitInPlay(context.state, defender) &&
        (getDefinition(context.state, defender.instanceId).cost ?? 0) >
          (getDefinition(context.state, attacker.instanceId).cost ?? 0)
      );
    }
    case "hasInitiative": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
      return context.state.players[playerId].hasInitiative;
    }
    case "hasKeyword":
      return resolveTarget(condition.target, context).some((card) =>
        card.keywords.includes(condition.keyword),
      );
    case "hasTarget":
      return compare(
        resolveTarget(condition.target, context).length,
        condition.comparison ?? { operator: "gte", value: 1 },
      );
    case "resources": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
      return compare(context.state.players[playerId].resources, condition.comparison);
    }
    case "defeatedPowerAtLeast":
      return Number(context.choices?.defeatedPower) >= condition.amount;
    case "friendlyTraitDefeated":
    case "playedVillainy":
    case "heroDefeated":
    case "twoOpposingPlays":
    case "fewerResources":
    case "moreBaseDamage":
    case "baseUpgraded":
    case "readyResources":
    case "firstAttack":
    case "sourceIsAttacking":
    case "sourceIsDefending":
    case "firstRound":
    case "sourceStatus":
    case "allResourcesExhausted":
    case "aspectIcons":
      return constantConditionMet(context.state, context.state.cards[context.sourceId], condition);
    case "anyOf":
      return condition.conditions.some((c) => conditionMet(c, context));
    case "sourceIsUpgraded": {
      const source = context.state.cards[context.sourceId];
      return !!source && source.upgrades.length + source.shield + source.experience > 0;
    }
    case "sourceIsDamaged": {
      const source = context.state.cards[context.sourceId];
      return (source?.damage ?? 0) > 0;
    }
    case "unitsDefeatedThisPhase": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(context.playerId) : context.playerId;
      return compare(
        condition.controller === "any"
          ? context.state.phaseHistory.unitsDefeatedByController["player-one"] +
              context.state.phaseHistory.unitsDefeatedByController["player-two"]
          : context.state.phaseHistory.unitsDefeatedByController[playerId],
        condition.comparison,
      );
    }
  }
}

function controllerFor(
  controller: "any" | "friendly" | "opponent" | undefined,
  playerId: PlayerId,
): PlayerId {
  return controller === "opponent" ? opponentOf(playerId) : playerId;
}

function playerForTarget(
  target: Extract<SwuEffect, { type: "indirectDamage" }>["target"],
  playerId: PlayerId,
): PlayerId {
  if (target.type !== "player") return opponentOf(playerId);
  if (target.controller === "friendly") return playerId;
  return opponentOf(playerId);
}

function playersForTarget(
  target: Extract<SwuEffect, { type: "createToken" }>["target"],
  playerId: PlayerId,
): PlayerId[] {
  if (target?.type !== "player") return [playerId];
  if (target.controller === "any") return [playerId, opponentOf(playerId)];
  if (target.controller === "opponent") return [opponentOf(playerId)];
  return [playerId];
}

function compare(value: number, comparison: SwuComparison): boolean {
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

export function checkDefeatedUnits(state: MatchState, playerId: PlayerId): void {
  for (const card of Object.values(state.cards)) {
    const hp = effectiveHp(state, card);
    if (isUnitInPlay(state, card) && card.damage >= hp) {
      moveCardToZone(state, card.instanceId, "discard");
      logMove(state, {
        playerId,
        type: "framework.defeat",
        message: `${targetLabel(card)} is defeated by damage.`,
        public: true,
      });
    }
  }
}

const tokenTitle = {
  beast: "Beast",
  battleDroid: "Battle Droid",
  cloneTrooper: "Clone Trooper",
  mandalorian: "Mandalorian",
  spy: "Spy",
  tieFighter: "TIE Fighter",
  xWing: "X-Wing",
} as const satisfies Partial<Record<Extract<SwuEffect, { type: "createToken" }>["token"], string>>;

function createUnitTokens(
  state: MatchState,
  token: keyof typeof tokenTitle,
  amount: number,
  playerId: PlayerId,
  ready = 0,
  withWeakness = false,
  withShield = false,
  withDamage = 0,
  sourceId?: string,
): void {
  const definition = Object.values(state.definitions).find(
    (candidate) => candidate.cardType === "token" && candidate.title === tokenTitle[token],
  );
  if (!definition) return;
  for (let index = 0; index < amount; index += 1) {
    const card = addCardToState(
      state,
      definition,
      playerId,
      definition.arena === "space" ? "spaceArena" : "groundArena",
      {
        exhausted: index >= ready,
        playedThisPhase: true,
      },
    );
    enqueue(state, {
      type: "trigger",
      playerId,
      event: { type: "created", sourceId: card.instanceId },
    });
    if (withShield) card.shield++;
    if (withDamage) dealDamage(state, card, withDamage, playerId, { sourceId });
    if (card.shield > 0) state.players[playerId].gaveTokenThisPhase = true;
    if (withWeakness) attachToken(state, "weakness", card, playerId, 1);
    logMove(state, {
      playerId,
      type: "effect.createToken",
      message: `${targetLabel(card)} ${definition.title} token was created.`,
      public: true,
    });
  }
}

function attachToken(
  state: MatchState,
  token: "weakness" | "advantage",
  unit: RuntimeCard,
  playerId: PlayerId,
  count: number,
) {
  if (!isUnitInPlay(state, unit)) return;
  const definition = Object.values(state.definitions).find(
    (c) => c.types.includes("token") && c.canonicalId === token,
  );
  if (!definition) throw new Error("Missing token definition: " + token);
  for (let i = 0; i < count; i++) {
    state.players[playerId].gaveTokenThisPhase = true;
    const upgrade = addCardToState(state, definition, unit.controller, unit.zone);
    unit.upgrades.push(upgrade.instanceId);
  }
}

export function executeEffects(effects: readonly SwuEffect[], context: ResolutionContext): void {
  const { state, playerId, sourceId, choices } = context;
  for (const [index, effect] of effects.entries()) {
    if (state.pendingChoices.length || state.resolution?.length) {
      enqueue(state, {
        type: "effects",
        continuation: index > 0,
        playerId,
        sourceId,
        choices,
        effects: effects.slice(index),
      });
      return;
    }
    executeEffect(effect, context);
    if (checkBases(state)) return;
    if (choices && state.pendingChoices[0]) state.pendingChoices[0].choices ??= choices;
  }
}

export function executeEffect(
  effect: SwuEffect,
  context: ResolutionContext,
  damageBonus?: number,
): void {
  const { state, playerId } = context;
  // Materialize the legal options at resolution time and keep instance IDs.
  // Saving only a definition ID would select every copy of the same card.
  if (
    effect.type !== "play" &&
    "target" in effect &&
    effect.target?.type === "card" &&
    effect.target.select
  ) {
    const target = effect.target;
    const legal = resolveTarget({ ...target, limit: undefined }, context);
    if (legal.length > 1) {
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        playerId: target.chooseBy === "opponent" ? opponentOf(playerId) : playerId,
        resolveFor: playerId,
        sourceId: context.sourceId,
        prompt: "Choose a target",
        options: legal.map((card) => ({
          id: card.instanceId,
          label: getDefinition(state, card.instanceId).title,
          effects: [
            { ...effect, target: { ...target, select: false, instanceId: card.instanceId } },
          ],
        })),
      });
      return;
    }
  }
  if (
    damageBonus === undefined &&
    (effect.type === "damage" ||
      effect.type === "damageFrom" ||
      effect.type === "damagePer" ||
      effect.type === "indirectDamage" ||
      (effect.type === "distribute" && effect.mode === "damage")) &&
    Object.values(state.cards).some(
      (c) =>
        c.controller === playerId &&
        isUnitInPlay(state, c) &&
        unitRuleActive(state, c, "increaseAbilityDamage"),
    ) &&
    (effect.type === "indirectDamage" || resolveTarget(effect.target, context).length)
  ) {
    state.pendingChoices.push({
      id: "choice-" + state.nextChoiceNumber++,
      playerId,
      sourceId: context.sourceId,
      prompt: "Increase ability damage by 1?",
      options: [
        { id: "yes", label: "Add 1", effects: [{ type: "resolveDamage", effect, bonus: 1 }] },
        {
          id: "no",
          label: "Keep original damage",
          effects: [{ type: "resolveDamage", effect, bonus: 0 }],
        },
      ],
    });
    return;
  }
  const adjusted = (amount: number) => (amount > 0 ? amount + (damageBonus ?? 0) : 0);
  switch (effect.type) {
    case "resolveDamage":
      executeEffect(effect.effect, context, effect.bonus);
      break;
    case "flipLeader": {
      const leader = state.cards[context.sourceId];
      if (leader.zone !== "leader") break;
      leader.flipped = !leader.flipped;
      logMove(state, {
        playerId,
        type: "effect.flipLeader",
        public: true,
        message: activeTitle(state, leader) + " is faceup.",
      });
      break;
    }
    case "deployLeader": {
      const leader = state.cards[context.sourceId];
      if (leader.zone !== "leader" || leader.exhausted) break;
      moveCardToZone(
        state,
        leader.instanceId,
        getDefinition(state, context.sourceId).arena === "space" ? "spaceArena" : "groundArena",
      );
      leader.deployedThisPhase = true;
      enqueue(state, {
        type: "trigger",
        playerId,
        event: { type: "deployed", sourceId: leader.instanceId },
      });
      break;
    }
    case "completeDefeat":
      moveCardToZone(state, effect.id, "discard", true);
      break;
    case "substituteAttacker":
      substituteAttacker(state, playerId, effect);
      break;
    case "inspect":
      inspectCards(effect, context);
      break;
    case "removeShield": {
      const card = resolveTarget(effect.target, context)[0];
      if (card?.shield > 0) {
        card.shield--;
        executeEffects(effect.then, context);
      }
      break;
    }
    case "discardTop": {
      const owner = effect.controller === "opponent" ? opponentOf(playerId) : playerId;
      const top = deckCards(state, owner).slice(0, effect.result === "difference" ? 2 : 1);
      const costs = top.map((c) => getDefinition(state, c.instanceId).cost ?? 0);
      for (const card of top) {
        moveCardToZone(state, card.instanceId, "discard");
        logMove(state, {
          type: "effect.discard",
          playerId,
          message: getDefinition(state, card.instanceId).title + " was discarded from the deck.",
          public: true,
        });
      }
      if (effect.result === "difference" && costs.length === 2) {
        executeEffects(
          [
            {
              type: "optional",
              effects: [
                {
                  type: "damage",
                  amount: Math.abs(costs[0] - costs[1]),
                  target: {
                    type: "card",
                    cardTypes: ["unit", "token", "leader"],
                    zones: ["groundArena", "spaceArena"],
                    select: true,
                    limit: 1,
                  },
                },
              ],
            },
          ],
          context,
        );
      } else if (effect.result === "boostIfCostSix" && costs[0] >= 6) {
        executeEffects(
          [{ type: "modifyStats", power: 4, hp: 0, duration: "attack", target: { type: "self" } }],
          context,
        );
      }
      break;
    }
    case "scanResources":
      scanResources(effect, context);
      break;
    case "guessCost":
      guessCost(context);
      break;
    case "chooseUpgrade":
      chooseUpgrade(effect, context);
      break;
    case "suppressTrait": {
      const player = state.players[opponentOf(playerId)];
      if (effect.trait) {
        (player.lostTraits ??= []).push(effect.trait);
        break;
      }
      // Do not leak hidden cards through the list of available trait names.
      const traits = new Set(
        allCards
          .flatMap((d) => [...(d.traits ?? []), ...(d.backSideTraits ?? [])])
          .map((t) => t.toLowerCase()),
      );
      state.pendingChoices.push({
        id: "choice-" + state.nextChoiceNumber++,
        playerId,
        sourceId: context.sourceId,
        prompt: "Name a Trait",
        options: [...traits].sort().map((trait) => ({
          id: trait,
          label: trait,
          effects: [{ type: "suppressTrait", trait }],
        })),
      });
      break;
    }
    case "giveWeakness":
      for (const id of effect.recipients)
        attachToken(state, "weakness", state.cards[id], playerId, 1);
      checkDefeatedUnits(state, playerId);
      break;
    case "selectCards":
      executeEffects(selectCards(effect, context), context);
      break;
    case "selectUpgrades":
      executeEffects(selectUpgrades(effect, context), context);
      checkDefeatedUnits(state, playerId);
      break;
    case "withTarget": {
      const selected = resolveTarget(effect.target, context)[0];
      if (selected)
        executeEffects(effect.effects, {
          ...context,
          choices: { ...context.choices, selected: selected.instanceId },
        });
      break;
    }
    case "noCombatDamage":
    case "preventCombat":
    case "doublePower": {
      for (const card of resolveTarget(effect.target, context)) {
        if (effect.type === "preventCombat") card.preventCombat = true;
        else if (effect.type === "noCombatDamage") card.noCombatDamage = true;
        else card.temporaryPower += effectivePower(state, card);
        logMove(state, {
          playerId,
          type: "effect." + effect.type,
          message: `${card.instanceId} modified through the phase.`,
          public: true,
        });
      }
      break;
    }
    case "markDefender": {
      for (const card of resolveTarget(effect.target, context))
        card.whileDefendingBonus = (card.whileDefendingBonus ?? 0) + effect.bonus;
      break;
    }
    case "attack": {
      const attackers = resolveTarget(effect.attacker ?? { type: "self" }, context).filter(
        (c) => c.controller === playerId && isUnitInPlay(state, c),
      );
      const ambush = effect.mode === "ambush";
      const available = effect.mode
        ? attackers.filter((c) => legalDefenders(state, c, ambush, effect.modifier).length)
        : attackers;
      if (effect.mode && available.length > 1) {
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          sourceId: context.sourceId,
          playerId,
          prompt: "Choose an attacker",
          options: available.map((c) => ({
            id: c.instanceId,
            label: getDefinition(state, c.instanceId).title,
            effects: [{ ...effect, attacker: { type: "card", instanceId: c.instanceId } }],
          })),
        });
        break;
      }
      const attacker = available[0];
      const defenders =
        attacker && effect.mode ? legalDefenders(state, attacker, ambush, effect.modifier) : [];
      if (effect.mode && !effect.defender && defenders.length > 1) {
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          sourceId: context.sourceId,
          playerId,
          prompt: "Choose a defender",
          options: defenders.map((c) => ({
            id: c.instanceId,
            label: getDefinition(state, c.instanceId).title,
            effects: [{ ...effect, defender: { type: "card", instanceId: c.instanceId } }],
          })),
        });
        break;
      }
      const defender = effect.defender ? resolveTarget(effect.defender, context)[0] : defenders[0];
      if (defender && effect.mode && !defenders.includes(defender)) break;
      if (!attacker || !defender) {
        logMove(state, {
          playerId,
          type: "effect.attack",
          message: "Attack effect had no legal target.",
          public: true,
        });
        break;
      }
      const result = resolveAttack(
        state,
        attacker.controller,
        attacker.instanceId,
        defender.instanceId,
        {
          ...effect.modifier,
          ignoreExhausted: ambush || effect.modifier?.ignoreExhausted,
        },
      );
      if (!result.success) {
        logMove(state, {
          playerId,
          type: "effect.attack",
          message: result.error ?? "Attack effect was not legal.",
          public: true,
        });
      } else {
        if (effect.then)
          enqueue(state, {
            type: "effects",
            playerId,
            sourceId: context.sourceId,
            choices: {
              ...context.choices,
              usedAttacker: attacker.instanceId,
              usedDefender: defender.instanceId,
            },
            effects: effect.then,
          });
        logMove(state, {
          playerId,
          type: "effect.attack",
          message: `${targetLabel(attacker)} attacked by an effect.`,
          public: true,
        });
      }
      break;
    }
    case "capture":
      for (const card of resolveTarget(effect.target, context)) {
        moveCardToZone(state, card.instanceId, "capture");
        logMove(state, {
          playerId,
          type: "effect.capture",
          message: `${targetLabel(card)} was captured.`,
          public: true,
        });
      }
      break;
    case "payToRepeat": {
      const capacity = state.players[playerId].readyResources;
      if (!capacity || effect.per < 1) break;
      state.pendingChoices.push({
        id: "choice-" + state.nextChoiceNumber++,
        playerId,
        sourceId: context.sourceId,
        prompt: "Choose resources to pay",
        options: Array.from({ length: capacity + 1 }, (_, amount) => ({
          id: String(amount),
          label: "Pay " + amount,
          effects:
            amount === 0
              ? []
              : [
                  { type: "payResources", amount },
                  ...Array.from(
                    { length: Math.floor(amount / effect.per) },
                    () => effect.effects,
                  ).flat(),
                ],
        })),
      });
      break;
    }
    case "rememberMode": {
      (state.cards[context.sourceId].modesThisPhase ??= []).push(effect.id);
      break;
    }
    case "choose": {
      const options = effect.onceEachPerPhase
        ? effect.choices
            .filter((o) => !state.cards[context.sourceId].modesThisPhase?.includes(o.id))
            .map((o) => ({
              ...o,
              effects: [{ type: "rememberMode" as const, id: o.id }, ...(o.effects ?? [])],
            }))
        : effect.choices;
      if (!options.length) break;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        playerId:
          effect.chooseBy === "opponent"
            ? opponentOf(playerId)
            : effect.chooseBy === "selectedOwner"
              ? (state.cards[context.choices?.selected ?? ""]?.owner ?? playerId)
              : playerId,
        resolveFor: playerId,
        sourceId: context.sourceId,
        prompt: "Choose one",
        options,
      });
      break;
    }
    case "conditional":
      executeEffects(
        conditionMet(effect.condition, context) ? effect.ifTrue : (effect.ifFalse ?? []),
        context,
      );
      break;
    case "createToken":
      if (effect.token === "force") {
        for (const tokenPlayerId of playersForTarget(effect.target, playerId)) {
          state.players[tokenPlayerId].force += effect.amount ?? 1;
        }
      } else if (effect.token === "credit") {
        for (const tokenPlayerId of playersForTarget(effect.target, playerId)) {
          state.players[tokenPlayerId].credits += effect.amount ?? 1;
        }
      } else if (effect.token === "weakness" || effect.token === "advantage") {
        if (effect.target)
          for (const unit of resolveTarget(effect.target, context))
            attachToken(state, effect.token, unit, playerId, effect.amount ?? 1);
        checkDefeatedUnits(state, playerId);
      } else if (effect.token === "shield") {
        const targets = effect.target
          ? resolveTarget(effect.target, context)
          : [state.cards[context.sourceId]].filter((card): card is RuntimeCard => !!card);
        for (const target of targets) {
          if (!isUnitInPlay(state, target)) continue;
          target.shield += effect.amount ?? 1;
          if ((effect.amount ?? 1) > 0) state.players[playerId].gaveTokenThisPhase = true;
        }
      } else {
        for (const tokenPlayerId of playersForTarget(effect.target, playerId)) {
          createUnitTokens(
            state,
            effect.token,
            effect.perSourceWeakness
              ? state.cards[context.sourceId].upgrades.filter(
                  (id) => getDefinition(state, id).canonicalId === "weakness",
                ).length
              : effect.perResources
                ? Math.floor(state.players[tokenPlayerId].resources / effect.perResources)
                : (effect.amount ?? 1),
            tokenPlayerId,
            effect.ready,
            effect.withWeakness,
            effect.withShield,
            effect.withDamage,
            context.sourceId,
          );
        }
        // Each token already produced an entry with its actual controller.
        if (effect.withWeakness || effect.withDamage) checkDefeatedUnits(state, playerId);
        break;
      }
      logMove(state, {
        playerId,
        type: "effect.createToken",
        message: `Created ${effect.amount ?? 1} ${effect.token} token.`,
        public: true,
      });
      break;
    case "defeatUpgrades":
      for (const unit of resolveTarget(effect.target, context)) {
        if (!isUnitInPlay(state, unit)) continue;
        const count = unit.shield + unit.experience + unit.upgrades.length;
        if (count)
          logMove(state, {
            type: "effect.defeatUpgrades",
            public: true,
            playerId,
            message: "Defeated " + count + " upgrades on " + unit.instanceId + ".",
          });
        unit.shield = unit.experience = 0;
        for (const upgrade of unit.upgrades) moveCardToZone(state, upgrade, "discard");
      }
      checkDefeatedUnits(state, playerId);
      break;
    case "damage": {
      const pool = resolveTarget(effect.target, context);
      const recipients =
        effect.random && pool.length ? [pool[randomIndex(state, pool.length)]] : pool;
      const nextPlayer = recipients[0]?.controller;
      const before = state.phaseHistory.unitsDefeatedByController[playerId];
      for (const card of recipients)
        dealDamage(state, card, adjusted(effect.amount), playerId, {
          sourceId: context.sourceId,
          preventable: effect.preventable,
        });
      checkDefeatedUnits(state, playerId);
      if (effect.drawPerFriendlyDefeat) {
        const lost = state.phaseHistory.unitsDefeatedByController[playerId] - before;
        if (lost > 0) drawCards(state, playerId, lost);
      }
      if (nextPlayer && effect.chain?.length) {
        const [amount, ...chain] = effect.chain;
        // Transfer the next decision to the controller at the time of the
        // hit. The recipient may be in its owner's discard by now.
        state.pendingChoices.push({
          id: "choice-" + state.nextChoiceNumber++,
          playerId: nextPlayer,
          sourceId: context.sourceId,
          prompt: "Deal " + amount + " damage?",
          options: [
            {
              id: "yes",
              label: "Deal " + amount,
              effects: [
                {
                  type: "damage",
                  target: {
                    type: "card",
                    controller: "any",
                    cardTypes: ["unit", "token", "leader"],
                    zones: ["groundArena", "spaceArena"],
                    select: true,
                    limit: 1,
                  },
                  amount,
                  chain,
                },
              ],
            },
            { id: "no", label: "Decline" },
          ],
        });
      }

      break;
    }
    case "damageFrom": {
      const source = resolveTarget(effect.source, context)[0];
      if (!source) {
        logMove(state, {
          playerId,
          type: "effect.damageFrom",
          message: "Source-based damage had no legal source.",
          public: true,
        });
        break;
      }
      const computed =
        effect.amount === "cost"
          ? (getDefinition(state, source.instanceId).cost ?? 0)
          : effect.amount === "raid"
            ? keywordValue(state, source, "raid")
            : effect.amount === "damage"
              ? source.damage
              : effect.amount === "damagePlusOne"
                ? source.damage + 1
                : effectivePower(state, source);
      const amount = adjusted(computed);
      for (const card of resolveTarget(effect.target, context)) {
        const remaining = Math.max(0, effectiveHp(state, card) - card.damage);
        const overflow =
          effect.excessIfOverwhelm && effectiveKeywords(state, source).includes("overwhelm")
            ? Math.max(0, amount - remaining)
            : 0;
        const dealt = dealDamage(state, card, amount - overflow, playerId, {
          sourceId: source.instanceId,
          preventable: effect.preventable,
        });
        const base = baseFor(state, card.controller);
        if (overflow > 0 && dealt && base)
          dealDamage(state, base, overflow, playerId, {
            sourceId: source.instanceId,
            preventable: effect.preventable,
          });
        logMove(state, {
          playerId,
          type: "effect.damageFrom",
          message: `${targetLabel(source)} dealt ${amount} damage to ${targetLabel(card)}.`,
          public: true,
        });
      }
      checkDefeatedUnits(state, playerId);
      break;
    }
    case "damagePer": {
      const multiplier = effect.multiplier ?? 1;
      for (const card of resolveTarget(effect.target, context)) {
        let count: number;
        switch (effect.per) {
          case "targetCount":
            count = resolveTarget(effect.count, context).length;
            break;
          case "healed":
            count = Number(context.choices?.healed ?? 0);
            break;
          case "resourcesMinusThree":
            count = Math.max(0, state.players[playerId].resources - 3);
            break;
          case "halfRemainingHp":
            count = Math.max(
              0,
              Math.floor(((getDefinition(state, card.instanceId).hp ?? 0) - card.damage) / 2),
            );
            break;
          case "cardsInHand":
            count = Object.values(state.cards).filter(
              (c) =>
                c.controller === controllerFor(effect.controller, playerId) && c.zone === "hand",
            ).length;
            break;
        }
        const amount = adjusted(count * multiplier);
        dealDamage(state, card, amount, playerId, { sourceId: context.sourceId });
        logMove(state, {
          playerId,
          type: "effect.damagePer",
          message: `${targetLabel(card)} was dealt ${amount} count-based damage.`,
          public: true,
        });
      }
      checkDefeatedUnits(state, playerId);
      break;
    }
    case "defeat":
      for (const card of resolveTarget(effect.target, context)) {
        if (getDefinition(state, card.instanceId).cardType === "base") {
          card.damage = getDefinition(state, card.instanceId).hp ?? card.damage;
          continue;
        }
        const power = effect.damageOwnBaseByPower ? effectivePower(state, card) : 0;
        moveCardToZone(state, card.instanceId, "discard");
        const base = baseFor(state, playerId);
        if (base && power > 0)
          dealDamage(state, base, power, playerId, { sourceId: context.sourceId });
        logMove(state, {
          playerId,
          type: "effect.defeat",
          message: `${targetLabel(card)} is defeated.`,
          public: true,
        });
      }
      break;
    case "delayed":
      state.delayedEffects.push({
        event: effect.trigger.event,
        playerId,
        sourceId: context.sourceId,
        playNumber: context.choices?.played
          ? state.cards[context.choices.played]?.playNumber
          : undefined,
        choices: context.choices,
        effects: effect.effects,
      });
      logMove(state, {
        playerId,
        type: "effect.delayed",
        message: `Delayed effect registered for ${effect.trigger.event}.`,
        public: true,
      });
      break;
    case "discard": {
      const pool = resolveTarget(effect.target, context);
      const recipients =
        effect.random && pool.length
          ? [pool[randomIndex(state, pool.length)]]
          : pool.slice(0, effect.amount ?? 1);
      for (const card of recipients) {
        moveCardToZone(state, card.instanceId, "discard");
        logMove(state, {
          playerId,
          type: "effect.discard",
          message: `${targetLabel(card)} was discarded.`,
          public: true,
        });
      }
      break;
    }
    case "distribute":
      for (const card of resolveTarget(effect.target, context)) {
        const amount =
          effect.amount *
          (effect.per === "targetUpgrades"
            ? card.shield + card.experience + card.upgrades.length
            : effect.per === "defeatedExperience"
              ? Number(context.choices?.defeatedExperience ?? 0)
              : 1);
        if (effect.mode === "damage")
          dealDamage(state, card, adjusted(amount), playerId, { sourceId: context.sourceId });
        if (effect.mode === "healing") healDamage(state, card, amount, playerId);
        if (effect.mode === "experience" && amount > 0 && isUnitInPlay(state, card)) {
          card.experience += amount;
          state.players[playerId].gaveTokenThisPhase = true;
        }
        if (effect.mode === "advantage") state.players[card.controller].advantage += amount;
        logMove(state, {
          playerId,
          type: "effect.distribute",
          message: `${amount} ${effect.mode} distributed to ${targetLabel(card)}.`,
          public: true,
        });
      }
      checkDefeatedUnits(state, playerId);
      break;
    case "draw":
      drawCards(
        state,
        effect.ownerOf
          ? (resolveTarget(effect.ownerOf, context)[0]?.owner ?? playerId)
          : controllerFor(effect.controller, playerId),
        effect.amount,
      );
      break;
    case "exhaust":
      for (const card of resolveTarget(effect.target, context)) {
        exhaustCard(state, card);
        logMove(state, {
          playerId,
          type: "effect.exhaust",
          message: `${targetLabel(card)} was exhausted.`,
          public: true,
        });
      }
      break;
    case "gainKeyword":
      for (const card of resolveTarget(effect.target, context)) {
        if (effect.duration === "attack")
          (card.attackKeywords ??= []).push({
            keyword: effect.keyword,
            amount: effect.amount ?? 1,
          });
        else if (effect.duration === "phase")
          (card.phaseKeywords ??= []).push({ keyword: effect.keyword, amount: effect.amount ?? 1 });
        else if (!card.keywords.includes(effect.keyword)) card.keywords.push(effect.keyword);
        logMove(state, {
          playerId,
          type: "effect.gainKeyword",
          message: `${targetLabel(card)} gained ${effect.keyword}.`,
          public: true,
        });
      }
      break;
    case "gainTrait":
      for (const card of resolveTarget(effect.target, context)) {
        if (!card.traits.some((trait) => trait.toLowerCase() === effect.trait.toLowerCase())) {
          card.traits.push(effect.trait);
        }
        logMove(state, {
          playerId,
          type: "effect.gainTrait",
          message: `${targetLabel(card)} gained ${effect.trait}.`,
          public: true,
        });
      }
      break;
    case "heal":
      for (const card of resolveTarget(effect.target, context)) {
        if (!canBeHealed(state, card)) {
          logMove(state, {
            playerId,
            type: "effect.heal",
            message: `${targetLabel(card)} could not be healed.`,
            public: true,
          });
          continue;
        }
        if (effect.upTo) {
          const max = Math.min(card.damage, effect.amount);
          if (max > 0)
            state.pendingChoices.push({
              id: "choice-" + state.nextChoiceNumber++,
              playerId,
              sourceId: context.sourceId,
              prompt: "Choose damage to heal",
              options: Array.from({ length: max + 1 }, (_, n) => ({
                id: String(n),
                label: "Heal " + n,
                effects: [
                  {
                    type: "heal",
                    amount: n,
                    target: { type: "card", instanceId: card.instanceId },
                  },
                ],
              })),
            });
          continue;
        }
        // Count only after preceding effects have given their upgrades.
        const amount =
          effect.selectedCost && context.choices?.selected
            ? (getDefinition(state, context.choices.selected).cost ?? 0)
            : effect.amount *
              (effect.perFriendlyUpgrade
                ? Object.values(state.cards).reduce(
                    (sum, host) =>
                      sum +
                      (host.controller === playerId && isUnitInPlay(state, host)
                        ? host.shield + host.experience
                        : 0) +
                      host.upgrades.filter((id) => state.cards[id].controller === playerId).length,
                    0,
                  )
                : 1);
        const before = card.damage;
        healDamage(state, card, amount, playerId);
        if (effect.then && card.damage < before) executeEffects(effect.then, context);
      }
      break;
    case "ifYouDo":
      executeEffect(effect.doEffect, context);
      executeEffects(effect.thenEffects, context);
      break;
    case "indirectDamage": {
      const assignedPlayer = playerForTarget(effect.target, playerId);
      const base = Object.values(state.cards).find((card) => {
        const definition = state.definitions[card.definitionId];
        return card.controller === assignedPlayer && definition?.cardType === "base";
      });
      if (base)
        dealDamage(state, base, adjusted(effect.amount), playerId, {
          sourceId: context.sourceId,
          preventable: false,
        });
      logMove(state, {
        playerId,
        type: "effect.indirectDamage",
        message: `${adjusted(effect.amount)} indirect damage was assigned to ${assignedPlayer}.`,
        public: true,
      });
      break;
    }
    case "lasting":
      executeEffects(effect.effects, context);
      break;
    case "lookAt":
      logMove(state, {
        playerId,
        type: "effect.lookAt",
        message: "Looked at cards.",
        public: false,
      });
      break;
    case "loseKeyword":
      for (const card of resolveTarget(effect.target, context)) {
        if (effect.duration === "phase") (card.lostKeywords ??= []).push(effect.keyword);
        else card.keywords = card.keywords.filter((keyword) => keyword !== effect.keyword);
        logMove(state, {
          playerId,
          type: "effect.loseKeyword",
          message: `${targetLabel(card)} lost ${effect.keyword}.`,
          public: true,
        });
      }
      break;
    case "modifyStats":
      for (const card of resolveTarget(effect.target, context)) {
        if (effect.duration === "attack") {
          card.attackPower = (card.attackPower ?? 0) + (effect.power ?? 0);
        } else if (effect.duration === "whileSourceInPlay") {
          (card.linkedModifiers ??= []).push({
            sourceId: context.sourceId,
            power: effect.power ?? 0,
            hp: effect.hp ?? 0,
          });
        } else {
          card.temporaryPower += effect.power ?? 0;
          card.temporaryHp += effect.hp ?? 0;
        }
        logMove(state, {
          playerId,
          type: "effect.modifyStats",
          message: `${targetLabel(card)} gets ${effect.power ?? 0}/${effect.hp ?? 0}.`,
          public: true,
        });
      }
      if ((effect.hp ?? 0) < 0) checkDefeatedUnits(state, playerId);
      break;
    case "move":
      for (const card of resolveTarget(effect.target, context)) {
        moveCardToZone(state, card.instanceId, effect.to);
        logMove(state, {
          playerId,
          type: "effect.move",
          message: `${targetLabel(card)} moved to ${effect.to}.`,
          public: true,
        });
      }
      break;
    case "optional":
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        playerId,
        sourceId: context.sourceId,
        prompt: "Resolve optional effect?",
        options: [
          { id: "yes", label: "Yes", effects: effect.effects },
          { id: "no", label: "No", effects: [] },
        ],
      });
      break;
    case "nextPlayDiscount": {
      const key = effect.unitsOnly ? "nextUnitDiscount" : "nextPlayDiscount";
      state.players[playerId][key] = (state.players[playerId][key] ?? 0) + effect.amount;
      break;
    }
    case "payResources": {
      const payer = effect.controller === "opponent" ? opponentOf(playerId) : playerId;
      const paid = spendResources(state, payer, effect.amount) ? effect.amount : 0;
      logMove(state, {
        playerId: payer,
        type: "effect.payResources",
        message: `${payer} paid ${paid} resources.`,
        public: true,
      });
      break;
    }
    case "play":
      enqueue(state, {
        type: "play",
        playerId,
        sourceId: context.sourceId,
        effect,
        choices: context.choices,
      });
      break;
    case "allowFromDiscard":
      for (const card of resolveTarget(effect.target, context))
        if (card.owner === playerId && card.zone === "discard")
          card.playFromDiscard = {
            discount: effect.discount,
            free: effect.free,
            then: effect.then,
          };
      break;
    case "consumeTrigger": {
      const card = state.cards[context.sourceId];
      const used =
        effect.duration === "round" ? (card.usedThisRound ??= []) : (card.usedThisPhase ??= []);
      if (!used.includes(effect.index)) used.push(effect.index);
      break;
    }
    case "preventDamage":
      logMove(state, {
        playerId,
        type: "effect.preventDamage",
        message: "Damage prevention effect is active.",
        public: true,
      });
      break;
    case "skipNextReady":
      for (const card of resolveTarget(effect.target, context)) card.skipNextReady = true;
      break;
    case "ready":
      for (const card of resolveTarget(effect.target, context)) {
        if (unitRuleActive(state, card, "cannotReady")) continue;
        const changed = card.exhausted;
        readyCard(state, card);
        if (changed && effect.then) executeEffects(effect.then, context);
        logMove(state, {
          playerId,
          type: "effect.ready",
          message: `${targetLabel(card)} was readied.`,
          public: true,
        });
      }
      break;
    case "replacement":
      executeEffects(effect.effects, context);
      break;
    case "restrictAttack":
      for (const card of resolveTarget(effect.target, context)) {
        logMove(state, {
          playerId,
          type: "effect.restrictAttack",
          message: `${targetLabel(card)} has attack restriction ${effect.restriction}.`,
          public: true,
        });
      }
      break;
    case "reorder":
      for (const card of resolveTarget(effect.target, context)) {
        placeInDeck(state, card.instanceId, effect.destination);
        logMove(state, {
          playerId,
          type: "effect.reorder",
          message: `${targetLabel(card)} was moved to the ${effect.destination}.`,
          public: false,
        });
      }
      break;
    case "resource":
      for (const card of resolveTarget(effect.target, context).slice(
        0,
        effect.per ? resolveTarget(effect.per, context).length : undefined,
      )) {
        moveCardToZone(state, card.instanceId, "resource");
        card.exhausted = !effect.ready;
        if (effect.ready) state.players[card.controller].readyResources += 1;
        enqueue(state, {
          type: "trigger",
          playerId: card.controller,
          event: { type: "resourced", sourceId: card.instanceId },
        });
        logMove(state, {
          playerId,
          type: "effect.resource",
          message: "A card became a resource.",
          public: true,
        });
      }
      break;
    case "revealTop": {
      for (const owner of playersForTarget(
        { type: "player", controller: effect.controller },
        playerId,
      )) {
        const top = deckCards(state, owner)[0];
        if (!top) continue;
        logMove(state, {
          type: "effect.reveal",
          playerId,
          message: `${owner} revealed ${getDefinition(state, top.instanceId).title}.`,
          public: true,
        });
        const match = resolveTarget(effect.match, context).includes(top);
        executeEffects(match ? effect.yes : (effect.no ?? []), {
          ...context,
          choices: { ...context.choices, revealed: top.instanceId },
        });
      }
      break;
    }
    case "reveal":
      for (const card of resolveTarget(
        effect.target.type === "player"
          ? { type: "card", zones: ["hand"], controller: effect.target.controller }
          : effect.target,
        context,
      ))
        logMove(state, {
          playerId,
          type: "effect.reveal",
          message: getDefinition(state, card.instanceId).title + " was revealed.",
          public: true,
        });
      break;
    case "search":
      for (const card of resolveTarget(effect.target, context)) {
        moveCardToZone(state, card.instanceId, effect.destination);
        logMove(state, {
          playerId,
          type: "effect.search",
          message: `${targetLabel(card)} was found by search.`,
          public: effect.reveal ?? false,
        });
      }
      break;
    case "sequential":
    case "simultaneous":
      executeEffects(effect.effects, context);
      break;
    case "takeControl":
      for (const card of resolveTarget(effect.target, context)) {
        changeController(state, card, playerId);
        if (effect.untilRegroup) card.returnToOwnerAtRegroup = true;
        if (effect.weakness)
          executeEffects(
            [
              {
                type: "createToken",
                token: "weakness",
                amount: effect.weakness,
                target: { type: "card", instanceId: card.instanceId },
              },
            ],
            context,
          );
        logMove(state, {
          playerId,
          type: "effect.takeControl",
          message: `${targetLabel(card)} changed controller.`,
          public: true,
        });
      }
      checkDefeatedUnits(state, playerId);
      break;
    case "useForce":
      state.players[playerId].force = Math.max(
        0,
        state.players[playerId].force - (effect.amount ?? 1),
      );
      logMove(state, {
        playerId,
        type: "effect.useForce",
        message: "The Force was used.",
        public: true,
      });
      break;
  }
}
