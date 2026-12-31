import type { SwuEffect } from "@tcg/star-wars-unlimited-types";
import { drawPlan, openingAction } from "./opening.ts";
import { playPrice, legalHosts, canPlayByEffect } from "./play-cost.ts";
import { conditionMet, executeEffects, checkDefeatedUnits } from "./effects.ts";
import { dealDamage } from "./damage.ts";
import { actionPrice, exhaustCard } from "./costs.ts";
import {
  advancePriority,
  endMatch,
  checkBases,
  drawCards,
  offerResource,
  readyForRound,
  startRound,
} from "./phases.ts";
import { collectWindow, resolveWaitingAbility } from "./triggers.ts";
import { drain, enqueue, orderTriggers, selectTrigger } from "./resolution.ts";
import { resolveAttack, finishAttack } from "./combat.ts";
import {
  deckCards,
  placeInDeck,
  activeTitle,
  visibleAbility,
  deployed,
  baseFor,
  unitRuleActive,
  isUnitInPlay,
  effectiveTraits,
  effectiveKeywords,
  getDefinition,
  logMove,
  moveCardToZone,
  opponentOf,
} from "./state.ts";
import { resolveTarget } from "./targets.ts";
import type {
  CommandResult,
  MatchState,
  PlayerId,
  RuntimeEvent,
  SwuCommand,
  RuntimeCard,
  ResolutionStep,
} from "./types.ts";

function fail(state: MatchState, error: string): CommandResult {
  return { success: false, error, state };
}

function ok(state: MatchState): CommandResult {
  return { success: true, state };
}

function requireActive(state: MatchState, playerId: PlayerId): string | null {
  if (state.phase === "complete") return "Match is complete.";
  if (state.pendingChoices.length > 0) return "A pending choice must be resolved first.";
  if (state.phase !== "action") return "Only legal in the action phase.";
  if (state.activePlayer !== playerId) return "It is not that player's turn.";
  return null;
}

function eligiblePilotHost(state: MatchState, playerId: PlayerId, id: string) {
  const unit = state.cards[id];
  if (!unit || unit.controller !== playerId || !isUnitInPlay(state, unit)) return false;
  if (!effectiveTraits(state, unit).some((trait) => trait.toLowerCase() === "vehicle"))
    return false;
  return !unit.upgrades.some((upgrade) =>
    effectiveTraits(state, state.cards[upgrade]).some((trait) => trait.toLowerCase() === "pilot"),
  );
}

export function executeTriggeredAbilities(
  state: MatchState,
  event: RuntimeEvent,
  playerId: PlayerId,
) {
  enqueue(state, { type: "trigger", event, playerId });
  continueResolution(state);
}

function continueResolution(state: MatchState) {
  drain(state, (step, simultaneous) => {
    switch (step.type) {
      case "play":
        resolvePlayEffect(state, step);
        break;
      case "effects":
        executeEffects(step.effects, {
          state,
          sourceId: step.sourceId,
          playerId: step.playerId,
          choices: step.choices,
        });
        break;
      case "trigger":
        collectWindow(state, [step, ...simultaneous]);
        break;
      case "choice":
        state.pendingChoices.push(step.choice);
        break;
      case "order":
        orderTriggers(state, step.window);
        break;
      case "ability":
        resolveWaitingAbility(state, step.ability);
        break;
      case "combatDamage":
        finishAttack(state, step.playerId);
        break;
      case "drawBoth":
        drawCards(state, "player-one", drawPlan(state, "player-one", "regroup").amount);
        drawCards(state, "player-two", drawPlan(state, "player-two", "regroup").amount);
        break;
      case "resourceChoice":
        offerResource(state, step.playerId);
        break;
      case "readyForRound":
        readyForRound(state);
        break;
      case "startRound":
        startRound(state);
        break;
      case "advance":
        advancePriority(state);
        break;
    }
    checkBases(state);
  });
}

export function applyCommand(state: MatchState, command: SwuCommand) {
  const result = dispatch(state, command);
  if (result.success && state.phase !== "complete") continueResolution(state);
  return result;
}

type PlayStep = Extract<ResolutionStep, { type: "play" }>;

function resolvePlayEffect(state: MatchState, step: PlayStep) {
  const { effect, sourceId, playerId, choices } = step;
  const pool = resolveTarget(effect.target, { state, sourceId, playerId, choices });
  const eligible = pool.filter(
    (card) => card.controller === playerId && canPlayByEffect(state, card, effect),
  );
  if (eligible.length > 1) {
    state.pendingChoices.push({
      id: "choice-" + state.nextChoiceNumber++,
      playerId,
      sourceId,
      choices,
      prompt: "Choose a card to play",
      options: eligible.map((card) => ({
        id: card.instanceId,
        label: activeTitle(state, card),
        effects: [{ ...effect, target: { type: "card", instanceId: card.instanceId } }],
      })),
    });
    return;
  }
  const card = eligible[0];
  if (!card) {
    if (effect.searched)
      for (const item of pool)
        if (item.reserved) placeInDeck(state, item.instanceId, "bottomOfDeck");
    logMove(state, {
      type: "effect.play",
      playerId,
      message: "No legal card to play.",
      public: false,
    });
    return;
  }
  let hostId = effect.hostId;
  if (getDefinition(state, card.instanceId).cardType === "upgrade" && !hostId) {
    const hosts = legalHosts(state, card);
    if (hosts.length > 1) {
      state.pendingChoices.push({
        id: "choice-" + state.nextChoiceNumber++,
        playerId,
        sourceId,
        choices,
        prompt: "Choose an attachment",
        options: hosts.map((host) => ({
          id: host.instanceId,
          label: activeTitle(state, host),
          effects: [{ ...effect, hostId: host.instanceId }],
        })),
      });
      return;
    }
    hostId = hosts[0]?.instanceId;
  }
  const result = dispatch(
    state,
    { type: "playCard", playerId, cardId: card.instanceId, targetId: hostId },
    step,
  );
  if (!result.success && card.reserved) placeInDeck(state, card.instanceId, "bottomOfDeck");
  logMove(state, {
    type: "effect.play",
    playerId,
    message: result.success
      ? "Played a card through an ability."
      : (result.error ?? "Card could not be played."),
    public: result.success,
  });
}

function dispatch(state: MatchState, command: SwuCommand, play?: PlayStep): CommandResult {
  if (state.phase === "complete") return fail(state, "Match is complete.");
  switch (command.type) {
    case "activateAbility": {
      const activeError = requireActive(state, command.playerId);
      if (activeError) return fail(state, activeError);
      const card = state.cards[command.sourceId];
      if (!card || card.controller !== command.playerId)
        return fail(state, "Ability source is not controlled by player.");
      const definition = getDefinition(state, command.sourceId);
      const ability = (definition.abilities ?? [])[command.abilityIndex];
      if (!ability) return fail(state, "Ability does not exist.");
      if (
        ability.from
          ? card.zone !== ability.from
          : !deployed(card) && card.zone !== "leader" && card.zone !== "base"
      )
        return fail(state, "The ability source is in the wrong zone.");
      if (ability.kind !== "action" || !visibleAbility(card, ability))
        return fail(state, "Ability is not activatable.");
      if (ability.limit === "oncePerRound" && card.usedThisRound?.includes(command.abilityIndex))
        return fail(state, "Ability already used this round.");
      if (ability.limit === "oncePerPhase" && card.usedThisPhase?.includes(command.abilityIndex))
        return fail(state, "Ability already used this phase.");
      const epic = ability.trigger?.event === "epicAction";
      if (epic && card.epicActionUsed) return fail(state, "Epic action already used.");
      const deployment =
        definition.cardType === "leader" &&
        epic &&
        ability.effects?.some(
          (e) =>
            e.type === "move" &&
            e.target.type === "self" &&
            (e.to === "groundArena" || e.to === "spaceArena"),
        );
      if (deployment && card.zone !== "leader")
        return fail(state, "Only undeployed leaders can deploy.");
      const host = command.targetId ? state.cards[command.targetId] : undefined;
      if (
        command.targetId !== undefined &&
        (!deployment ||
          !ability.mayDeployAsPilot ||
          !eligiblePilotHost(state, command.playerId, command.targetId))
      )
        return fail(state, "A leader pilot needs a friendly Vehicle unit without a Pilot.");
      const resolutionContext = {
        state,
        playerId: command.playerId,
        sourceId: command.sourceId,
      };
      const conditionsMet = (ability.conditions ?? []).every((c) =>
        conditionMet(c, resolutionContext),
      );
      if (
        deployment &&
        (!conditionsMet || state.players[command.playerId].resources < (definition.cost ?? 0))
      )
        return fail(state, "Not enough resources to deploy.");
      const price = actionPrice(ability, resolutionContext);
      if ("error" in price) return fail(state, price.error);
      if (ability.limit === "oncePerRound") (card.usedThisRound ??= []).push(command.abilityIndex);
      if (ability.limit === "oncePerPhase") (card.usedThisPhase ??= []).push(command.abilityIndex);
      if (epic) card.epicActionUsed = true;
      if (host) {
        moveCardToZone(state, card.instanceId, host.zone);
        host.upgrades.push(card.instanceId);
      } else {
        executeEffects(
          [...price.effects, ...(conditionsMet ? (ability.effects ?? []) : [])],
          resolutionContext,
        );
      }
      if (deployment && deployed(card)) {
        card.deployedThisPhase = true;
        enqueue(state, {
          type: "trigger",
          event: { type: "deployed", sourceId: command.sourceId },
          playerId: command.playerId,
        });
      }
      logMove(state, {
        playerId: command.playerId,
        type: "move.activateAbility",
        message: `${definition.title} resolves an ability.`,
        public: true,
      });
      enqueue(state, { type: "advance" });
      return ok(state);
    }
    case "attack": {
      const activeError = requireActive(state, command.playerId);
      if (activeError) return fail(state, activeError);
      const attackResult = resolveAttack(
        state,
        command.playerId,
        command.attackerId,
        command.defenderId,
      );
      if (!attackResult.success) return fail(state, attackResult.error ?? "Attack is not legal.");
      enqueue(state, { type: "advance" });
      return ok(state);
    }
    case "concede":
      endMatch(state, opponentOf(command.playerId));
      logMove(state, {
        playerId: command.playerId,
        type: "move.concede",
        message: "Player conceded.",
        public: true,
      });
      return ok(state);
    case "startGame":
    case "mulligan":
    case "keepHand":
    case "openingResources": {
      const error = openingAction(state, command);
      return error ? fail(state, error) : ok(state);
    }
    case "takeInitiative": {
      const error = requireActive(state, command.playerId);
      if (error) return fail(state, error);
      if (state.initiativeTakenBy) return fail(state, "Initiative already taken.");
      state.players[command.playerId].hasInitiative = true;
      state.players[opponentOf(command.playerId)].hasInitiative = false;
      state.players[command.playerId].passed = true;
      state.initiativeTakenBy = command.playerId;
      logMove(state, {
        playerId: command.playerId,
        type: "move.takeInitiative",
        message: "Took initiative.",
        public: true,
      });
      enqueue(
        state,
        { type: "trigger", playerId: command.playerId, event: { type: "initiativeTaken" } },
        { type: "advance" },
      );
      return ok(state);
    }
    case "pass": {
      const activeError = requireActive(state, command.playerId);
      if (activeError) return fail(state, activeError);
      state.players[command.playerId].passed = true;
      logMove(state, {
        playerId: command.playerId,
        type: "move.pass",
        message: "Player passed.",
        public: true,
      });
      enqueue(state, { type: "advance" });
      return ok(state);
    }
    case "playCard": {
      const activeError = play ? null : requireActive(state, command.playerId);
      if (activeError) return fail(state, activeError);
      const card = state.cards[command.cardId];
      if (!card || card.controller !== command.playerId)
        return fail(state, "Card is not controlled by player.");
      const definition = getDefinition(state, command.cardId);
      const modifier = play?.effect ?? (card.zone === "discard" ? card.playFromDiscard : undefined);
      if (
        !["unit", "upgrade", "event"].includes(definition.cardType) ||
        definition.types.includes("token")
      )
        return fail(state, "This card cannot be played.");
      const isSmugglePlay =
        !play && card.zone === "resource" && effectiveKeywords(state, card).includes("smuggle");
      const fortify = definition.cardType === "upgrade" && card.keywords.includes("fortify");
      const pilotTarget = command.targetId
        ? state.cards[command.targetId]
        : fortify
          ? baseFor(state, command.playerId)
          : undefined;
      if (definition.cardType === "upgrade" && !pilotTarget)
        return fail(state, "An upgrade requires a legal attachment.");
      const isPilotingPlay =
        card.zone === "hand" && card.keywords.includes("piloting") && !!pilotTarget;
      const isUpgradeAttach = definition.cardType === "upgrade" && !!pilotTarget;
      if (!modifier && card.zone !== "hand" && !isSmugglePlay)
        return fail(state, "Card is not playable from its current zone.");
      if (isPilotingPlay && !eligiblePilotHost(state, command.playerId, pilotTarget.instanceId))
        return fail(state, "Pilot target must be a friendly Vehicle unit without a Pilot.");
      if (isUpgradeAttach) {
        const restrictedLegalAttach = legalHosts(state, card).includes(pilotTarget);
        if (!restrictedLegalAttach) {
          return fail(state, "Upgrade target is not legal.");
        }
      }
      const price = playPrice(state, card, command.payment, {
        ...modifier,
        pilot: isPilotingPlay,
        smuggle: isSmugglePlay,
      });
      if ("error" in price) return fail(state, price.error ?? "Invalid payment.");
      if (!price.canPay) return fail(state, "Not enough ready resources to play this card.");
      if (pilotTarget && price.exploited.includes(pilotTarget.instanceId))
        return fail(state, "The host must remain in play.");
      const player = state.players[command.playerId];
      if (command.payment?.copyFromDiscard?.length) {
        card.copiedWhenPlayed = command.payment.copyFromDiscard.map(
          (id) => state.cards[id].definitionId,
        );
        for (const id of command.payment.copyFromDiscard) placeInDeck(state, id, "bottomOfDeck");
      }
      player.cardsPlayedThisPhase = (player.cardsPlayedThisPhase ?? 0) + 1;
      if (definition.aspects?.includes("villainy")) player.playedVillainyThisPhase = true;
      player.credits -= price.credits;
      for (const id of price.exhaust) exhaustCard(state, state.cards[id]);
      for (const id of [...price.resourceIds, ...price.exploited]) {
        moveCardToZone(state, id, "discard");
        logMove(state, {
          type: "effect.defeat",
          playerId: command.playerId,
          message: "A card was defeated to pay a cost.",
          public: true,
        });
      }
      for (const id of price.unitIds) dealDamage(state, state.cards[id], 1, command.playerId);
      if (command.payment?.smuggleDamageTarget)
        dealDamage(
          state,
          state.cards[command.payment.smuggleDamageTarget],
          price.smuggleDamage,
          command.playerId,
        );
      if (price.unitIds.length || price.smuggleDamage) checkDefeatedUnits(state, command.playerId);
      if (price.unit) delete player.nextUnitDiscount;
      delete player.nextPlayDiscount;
      if (price.unit) player.unitsPlayed = (player.unitsPlayed ?? 0) + 1;
      logMove(state, {
        type: "cost.play",
        playerId: command.playerId,
        message: `Paid ${price.due} resources and ${price.credits} Credits.`,
        public: true,
      });
      const playZone =
        definition.cardType === "event"
          ? "discard"
          : isPilotingPlay || isUpgradeAttach
            ? pilotTarget.zone
            : definition.arena === "space"
              ? "spaceArena"
              : "groundArena";
      const smuggleReplacement = isSmugglePlay ? deckCards(state, command.playerId)[0] : undefined;
      const wasInDiscard = card.zone === "discard";
      if (wasInDiscard) card.damage = card.experience = card.shield = 0;
      card.playNumber = (card.playNumber ?? 0) + 1;
      moveCardToZone(state, command.cardId, playZone);
      card.playedThisPhase = true;
      if (isPilotingPlay) {
        pilotTarget.upgrades.push(command.cardId);
        logMove(state, {
          playerId: command.playerId,
          type: "framework.piloting.attach",
          message: `${definition.title} was attached as a Pilot.`,
          public: true,
        });
      }
      if (isUpgradeAttach) {
        pilotTarget.upgrades.push(command.cardId);
        logMove(state, {
          playerId: command.playerId,
          type: "framework.upgrade.attach",
          message: `${definition.title} was attached as an upgrade.`,
          public: true,
        });
      }
      if (isSmugglePlay && smuggleReplacement) {
        moveCardToZone(state, smuggleReplacement.instanceId, "resource");
        smuggleReplacement.exhausted = true;
        logMove(state, {
          playerId: command.playerId,
          type: "framework.smuggle.replace",
          message: "Smuggle replaced the resource with the top card of the deck.",
          public: true,
        });
      }
      if (isUnitInPlay(state, card))
        card.exhausted = !modifier?.ready && !unitRuleActive(state, card, "entersReady");
      if (modifier?.then?.length)
        executeEffects(modifier.then, {
          state,
          sourceId: play?.sourceId ?? card.instanceId,
          playerId: command.playerId,
          choices: { ...play?.choices, played: card.instanceId },
        });
      enqueue(state, {
        type: "trigger",
        event: { type: "played", sourceId: command.cardId },
        playerId: command.playerId,
      });
      logMove(state, {
        playerId: command.playerId,
        type: "move.playCard",
        message: `${definition.title} was played.`,
        public: true,
      });
      if (!play) enqueue(state, { type: "advance" });
      return ok(state);
    }
    case "resolveChoice": {
      const choice = state.pendingChoices[0];
      if (choice?.id !== command.choiceId) return fail(state, "A different choice is resolving.");
      if (!choice || choice.playerId !== command.playerId)
        return fail(state, "Choice is not available.");
      const option = choice.options.find((candidate) => candidate.id === command.optionId);
      if (!option) return fail(state, "Choice option is not available.");
      state.pendingChoices.shift();
      if (choice.order) selectTrigger(state, choice.order, option.id);
      else
        (state.resolution ??= []).unshift({
          type: "effects",
          playerId: choice.resolveFor ?? choice.playerId,
          sourceId: choice.sourceId,
          effects: option.effects ?? [],
          choices: choice.choices,
        });
      logMove(state, {
        playerId: command.playerId,
        type: "move.resolveChoice",
        message: "Choice resolved.",
        public: true,
      });
      return ok(state);
    }
  }
}
