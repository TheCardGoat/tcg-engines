import { applyRiftboundCorrection } from "./correction.ts";
import { ResourceShortfall } from "./legality.ts";
import { recordMoveLog } from "./move-log.ts";
import {
  startShowdown,
  stageShowdowns,
  finishShowdown,
  damagePrompt,
  assignDamage,
} from "./combat.ts";
import { beginEndingPhase, startTurn, runTask } from "./turn-tasks.ts";
import { performShowOff } from "./show-off.ts";
import { destinationCount, hasAddEffect } from "./effect-walk.ts";
import {
  finalizeAbility,
  repeatEnergy,
  chosenPlayAbility,
  optionalPlayCosts,
} from "./finalization.ts";
import { beginExecution, finishExecution, endExecution, ExecutionPaused } from "./execution.ts";
import {
  activatedAbilities,
  battlefieldActivatedAbilities,
  battlefieldAbilityUsage,
  availableTriggerModes,
  triggerPerformed,
  performTrigger,
} from "./abilities.ts";
import { maximalTargetSubset } from "./target-groups.ts";
import type { CardCost, Timing } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type {
  Action,
  ActionResult,
  TournamentRemedy,
  CardInstance,
  CardIdentification,
  ChainItem,
  GameState,
  PlayerId,
  PendingPlay,
  Source,
} from "./types.ts";
import {
  withUnitedRepeat,
  dragonRoostLocations,
  requiredPlayLocations,
  hiddenCapacity,
  activationChoiceDiscount,
  maximumEmpowerments,
  hasCardKind,
  inShowdown,
  base,
  rulesTextInstances,
  passiveCount,
  matchingPlayAllowances,
  canPlayBanished,
  board,
  targetCandidates,
  canSpendBuffs,
  conditionMet,
  victoryScore,
  definition,
  keyword,
  might,
  other,
  playLocations,
  nextUnitAnyBattlefield,
  ambushLocation,
  unitPlayAllowed,
  moveDestinations,
  standardMoveConnected,
  movementCost,
  optionalPlayDiscountChoices,
  pendingPlayLocations,
  playAbility,
  tagChoices,
  trashPlayOptions,
  spellNameForbidden,
  identifyCardName,
  chosenSpellDiscounts,
  activatedEnergyDiscount,
  units,
  tags,
} from "./queries.ts";
import { createInstance } from "./setup.ts";
import { shuffle } from "./random.ts";
import { bindPaymentTargets, payCardCosts, prepareCardCosts } from "./costs.ts";
import { pendingPlayChoices, abilityChoices } from "./choices.ts";
import {
  exhaust,
  recordPermanentFinalization,
  IllegalAction,
  checkVictory,
  attach,
  bindTargets,
  finishInspection,
  finishRecycleOrder,
  finishSplitDamage,
  inspectReplacement,
  bindDestinations,
  cleanup,
  deflectCost,
  discard,
  draw,
  channelRunes,
  emit,
  emitAfterPlay,
  emitSpellTargets,
  emitTargets,
  enter,
  event,
  moveUnits,
  completeMovementPayment,
  pay,
  relocate,
  reveal,
  recycle,
  ready,
  rememberCards,
  replaceUnitTokens,
  createPermanentAt,
  requireLegal,
  resolveEffects,
  sourceOf,
  refreshBoard,
  spendBuffs,
  spendXp,
} from "./runtime.ts";

function pushChain(state: GameState, item: ChainItem, origin: "action" | "trigger"): void {
  state.chainOrigin ??= origin;
  state.chain.push(item);
  state.priority = item.controller;
  state.passes = 0;
}
// Core 430.2: triggered and activated Add abilities resolve on finalization.
function finalizeNonSpellAbility(
  state: GameState,
  item: ChainItem,
  origin: "action" | "trigger",
): void {
  item.isAbility = true;
  if (hasAddEffect(item.ability.effects)) {
    const parent = state.resolution,
      parentPrompt = state.prompt;
    state.prompt = undefined;
    state.resolution = {
      item,
      remaining: [...item.ability.effects],
      remembered: item.remembered,
      parent,
      parentPrompt,
      deferCleanup:
        parentPrompt?.type === "replacementPayment" ||
        parentPrompt?.type === "equipPayment" ||
        parentPrompt?.type === "effectPayment",
    };
    resolveEffects(state);
  } else {
    if (state.showdown && origin === "action") state.showdown.passes = 0;
    pushChain(state, item, origin);
    cleanup(state);
  }
}

function cancelPendingPlay(state: GameState, pending: PendingPlay): void {
  const card = state.cards[pending.card];
  if (pending.tokenEntry || pending.createdOnChain) relocate(state, card, "removed");
  else {
    relocate(state, card, pending.original.zone, pending.original.location);
    state.cards[card.id] = structuredClone(pending.original);
  }
  if (pending.originalIndex !== undefined) {
    const list =
      state.players[pending.original.owner][pending.original.zone === "trash" ? "trash" : "hand"];
    list.splice(list.indexOf(card.id), 1);
    list.splice(pending.originalIndex, 0, card.id);
  }
  event(state, { type: "playCancelled", player: pending.controller, card: card.id });
  state.prompt = undefined;
}

function replayBlockedAtOriginalBattlefield(state: GameState, pending: PendingPlay): boolean {
  if (!pending.replayToOriginalLocation) return false;
  const field = state.battlefields.find((field) => field.id === pending.location);
  if (!field || getGameplayCard(field.cardId).behavior?.passive !== "forbidUnitPlaysHere")
    return false;
  if (pendingPlayLocations(state, pending).length) return false;
  // Dragon Roost can create a competing location requirement. Payment can happen in the prompt.
  return !dragonRoostLocations(state, definition(state.cards[pending.card])).some(
    (roost) =>
      pendingPlayLocations(state, {
        ...pending,
        locationRequirements: [...(pending.locationRequirements ?? []), roost],
      }).length > 0,
  );
}

function advance(state: GameState): void {
  refreshBoard(state);
  let iterations = 0;
  while (!state.winner && !state.prompt) {
    if (++iterations > 10000) throw new Error("Engine task loop exceeded limit");
    if (
      state.expiration &&
      (state.resolution ||
        state.chain.length ||
        state.triggers.length ||
        state.pendingPlays?.length)
    )
      state.expiration.feprPerformed = true;
    if (state.resolution) {
      resolveEffects(state);
      continue;
    }
    // Remove used occurrences before comparing task order with effect-driven card plays.
    state.triggers = state.triggers.filter(
      (trigger) =>
        (!trigger.ability.requiresSurvival ||
          (state.cards[trigger.source.id]?.zone === "board" &&
            state.cards[trigger.source.id].version === trigger.source.version)) &&
        (!trigger.ability.oncePerTurn ||
          !triggerPerformed(state, trigger.source, trigger.abilityId)),
    );
    state.triggers.sort(
      (a, b) =>
        (a.batch ?? a.order) - (b.batch ?? b.order) ||
        Number(a.controller !== state.turnPlayer) - Number(b.controller !== state.turnPlayer),
    );
    const pending = state.pendingPlays?.[0];
    if (pending && (!state.triggers[0] || pending.order < state.triggers[0].order)) {
      // Core 354.3 and 358.5: finish the source effect before undoing the failed replay.
      if (replayBlockedAtOriginalBattlefield(state, pending)) {
        cancelPendingPlay(state, pending);
        state.pendingPlays!.shift();
        continue;
      }
      state.prompt = { type: "finalizePlay", player: pending.controller, pending };
      return;
    }
    if (state.triggers.length) {
      const first = state.triggers[0];
      const group = state.triggers.filter(
        (trigger) =>
          (trigger.batch ?? trigger.order) === (first.batch ?? first.order) &&
          trigger.controller === first.controller &&
          (!pending || trigger.order < pending.order) &&
          !state.orderedTriggers.includes(trigger.id),
      );
      if (group.length > 1) {
        state.prompt = {
          type: "orderTriggers",
          player: first.controller,
          ids: group.map((trigger) => trigger.id),
        };
        return;
      }
      if (first.subjectChoices?.length) {
        state.prompt = {
          type: "triggerSubject",
          player: first.controller,
          trigger: first.id,
          cards: first.subjectChoices.map((ref) => ref.id),
        };
        return;
      }
      if (first.ability.modesOncePerTurn) {
        const available = availableTriggerModes(state, first);
        let hasChoice = false;
        if (available.length)
          for (const choice of abilityChoices(
            state,
            first.controller,
            first.source,
            first.ability,
            first.ability.cardCosts,
          )) {
            if (
              choice.modes?.every((mode) => available.includes(mode)) &&
              new Set(choice.modes).size === choice.modes.length
            ) {
              hasChoice = true;
              break;
            }
          }
        if (!hasChoice) {
          state.triggers.shift();
          continue;
        }
      }
      first.ability = withUnitedRepeat(state, first.controller, first.ability);
      const specs = first.ability.targets ?? [];
      const options = specs.map((spec) =>
        targetCandidates(state, spec, first.controller, first.source),
      );
      if (specs.some((spec, i) => options[i].length < (spec.min ?? 1))) {
        state.triggers.shift();
        continue;
      }
      if (
        specs.length ||
        first.ability.modes?.length ||
        first.ability.repeat?.length ||
        first.ability.optional ||
        first.ability.cost ||
        first.ability.xpCost ||
        first.ability.exhaust ||
        first.ability.cardCosts?.length ||
        destinationCount(first.ability.effects) > 0
      ) {
        state.prompt = {
          type: "targets",
          player: first.controller,
          trigger: first,
          candidates: options,
        };
        return;
      }
      performTrigger(state, first);
      state.triggers.shift();
      finalizeNonSpellAbility(state, { ...first, targets: [] }, "trigger");
      continue;
    }
    if (state.chain.length) return;
    if (state.chainOrigin) {
      if (state.showdown && state.chainOrigin === "action")
        state.showdown.focus = other(state.showdown.focus);
      state.chainOrigin = undefined;
      state.priority = state.showdown?.focus ?? state.turnPlayer;
    }
    cleanup(state);
    if (state.winner) return;
    if (state.triggers.length) continue;
    if (stageShowdowns(state)) continue;
    if (state.tasks.length) {
      // Phase progression waits for a staged showdown's FEPR; only its resolution tasks may run.
      if (
        state.showdown &&
        !["combatResult", "combatControl", "combatEnd"].includes(state.tasks[0])
      )
        return;
      runTask(state);
      continue;
    }
    cleanup(state);
    return;
  }
}
function assertTiming(state: GameState, player: PlayerId, timing: Timing = "normal"): void {
  requireLegal(state.priority === player, "You do not have priority");
  requireLegal(!state.prompt && state.phase !== "mulligan", "Resolve the pending choice first");
  if (state.chain.length)
    requireLegal(timing === "reaction", "Only reactions can be played on a closed chain");
  else if (state.showdown)
    requireLegal(
      timing === "action" || timing === "reaction",
      "Showdown requires Action or Reaction",
    );
  else
    requireLegal(state.phase === "main" && state.turnPlayer === player, "Requires your main phase");
}
function owned(state: GameState, player: PlayerId, id: string): CardInstance {
  const card = state.cards[id];
  requireLegal(card && card.controller === player, "You do not control this card");
  return card;
}
function pass(state: GameState): void {
  if (state.chain.length) {
    if (++state.passes < 2) {
      state.priority = other(state.priority);
      return;
    }
    state.passes = 0;
    const item = state.chain.pop()!;
    state.resolution = { item, remaining: [...item.ability.effects], remembered: item.remembered };
    resolveEffects(state);
    if (state.chain.length) state.priority = state.chain.at(-1)!.controller;
    return;
  }
  requireLegal(state.showdown, "Pass is only available on a chain or in a showdown; use endTurn");
  if (++state.showdown.passes < 2) {
    state.showdown.focus = other(state.showdown.focus);
    state.priority = state.showdown.focus;
    return;
  }
  const showdown = state.showdown;
  showdown.closed = true;
  if (showdown.combat && showdown.skipDamageStep) {
    event(state, { type: "skippedCombatDamageStep", location: showdown.location });
    finishShowdown(state);
    return;
  }
  if (
    showdown.combat &&
    units(state, showdown.attacker, showdown.location).length &&
    units(state, showdown.defender, showdown.location).length
  )
    damagePrompt(state, showdown.attacker);
  else finishShowdown(state);
}
function useRune(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "rune" }>,
): void {
  const card = owned(state, player, action.card);
  requireLegal(
    card.zone === "board" && definition(card).kind === "rune",
    "Rune must be on the board",
  );
  if (action.mode === "energy") {
    requireLegal(card.ready, "Rune is exhausted");
    exhaust(state, player, [card]);
    state.players[player].energy++;
  } else {
    const domain = definition(card).domains[0];
    requireLegal(domain, "Rune has no domain");
    recycle(state, player, [card]);
    const p = state.players[player];
    p.power[domain] = (p.power[domain] ?? 0) + 1;
  }
  event(state, { type: "rune", card: card.id, player });
}
function activateAbility(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "activate" }>,
  paying = false,
): void {
  const field = state.battlefields.find((field) => field.id === action.card);
  if (field) {
    const option = battlefieldActivatedAbilities(state, player, field).find(
      (option) => option.id === action.ability,
    );
    requireLegal(option, "Battlefield ability is unavailable");
    const ability = option.ability;
    if (paying)
      requireLegal(
        ability.timing === "reaction" && hasAddEffect(ability.effects),
        "Only Add reactions can be used while paying costs",
      );
    else assertTiming(state, player, ability.timing);
    const source: Source = { id: field.id, cardId: field.cardId, location: field.id, version: 0 };
    const template = bindPaymentTargets(state, ability, action.costs);
    const finalized = finalizeAbility(template, action);
    const targets = bindTargets(state, finalized.ability, action.targets ?? [], player, source);
    const destinations = bindDestinations(
      state,
      { id: "pending", controller: player, source, ability: finalized.ability, targets },
      action.destinations,
    );
    const animationExpired = emitTargets(state, player, source, targets, false, finalized.ability);
    const payments = prepareCardCosts(
      state,
      player,
      source,
      [...(ability.cardCosts ?? []), ...finalized.cardCosts],
      action.costs,
    );
    requireLegal(!action.discountPower, "Battlefield ability has no optional Power discount");
    const baseCost = ability.cost ?? { energy: 0, power: 0, domains: [] };
    pay(
      state,
      player,
      {
        ...baseCost,
        energy: Math.max(
          0,
          (payments.ignoreBase ? 0 : baseCost.energy) +
            repeatEnergy(state, player, finalized.costs) -
            payments.energy -
            activatedEnergyDiscount(state, ability, targets, player, source),
        ),
        power: Math.max(0, (payments.ignoreBase ? 0 : baseCost.power) - payments.power),
      },
      undefined,
      deflectCost(state, player, targets),
      action.power,
      finalized.costs.flatMap((entry) =>
        Array.from({ length: entry.cost.power }, () => entry.cost.domains),
      ),
      action.energyPayment,
    );
    const { paidMight, paidCards, paidCardEnergy } = payCardCosts(
      state,
      player,
      source,
      payments.payments,
      action.costOrder,
      ability.exhaust,
      ability.xpCost,
      targets,
    );
    if (ability.oncePerTurn)
      (state.players[player].battlefieldAbilitiesUsed ??= []).push(
        battlefieldAbilityUsage(field, option),
      );
    finalizeNonSpellAbility(
      state,
      {
        id: `chain:${state.nextId++}`,
        controller: player,
        source,
        activatedBattlefield: true,
        activatedBaseEnergy: baseCost.energy,
        paidMight,
        paidCards,
        paidCardEnergy,
        targets,
        destinations,
        ability: finalizeAbility(template, action, payments.effects).ability,
      },
      "action",
    );
    if (animationExpired && !state.resolution) cleanup(state);
    return;
  }
  const card = owned(state, player, action.card);
  requireLegal(
    card.zone === "board" || card.zone === "legend",
    "Ability source must be on the board",
  );
  const option = activatedAbilities(state, card).find((option) => option.id === action.ability);
  const ability = option?.ability;
  const usageId = option?.usageId ?? action.ability;
  requireLegal(
    ability &&
      !(
        ability.keyword === "empower" &&
        card.empowered &&
        maximumEmpowerments(state, card) === 1
      ) &&
      conditionMet(state, ability.condition, player, card),
    "Ability is unavailable",
  );
  requireLegal(
    !ability.oncePerTurn || !card.usedAbilities?.includes(usageId),
    "This ability has already been chosen this turn",
  );
  if (paying)
    requireLegal(
      ability.timing === "reaction" && hasAddEffect(ability.effects),
      "Only Add reactions can be used while paying costs",
    );
  else assertTiming(state, player, ability.timing);
  const activatedSource = structuredClone(card);
  const source = sourceOf(card);
  const template = bindPaymentTargets(state, ability, action.costs);
  const finalized = finalizeAbility(template, action);
  const targets = bindTargets(state, finalized.ability, action.targets ?? [], player, source);
  const destinations = bindDestinations(
    state,
    { id: "pending", controller: player, source, ability: finalized.ability, targets },
    action.destinations,
  );
  const animationExpired = emitTargets(state, player, source, targets, false, finalized.ability);
  const payments = prepareCardCosts(
    state,
    player,
    card,
    [...(ability.cardCosts ?? []), ...finalized.cardCosts],
    action.costs,
  );
  const choiceDiscount = activationChoiceDiscount(state, card, ability);
  const discountPower = action.discountPower ?? 0;
  requireLegal(
    Number.isInteger(discountPower) && discountPower >= 0 && discountPower <= choiceDiscount,
    "Invalid activation discount allocation",
  );
  const firstGearDiscount =
    hasCardKind(definition(activatedSource), "gear") &&
    !state.players[player].gearAbilitiesFinalizedThisTurn
      ? state.battlefields.reduce(
          (sum, field) =>
            sum +
            (field.controller === player
              ? (getGameplayCard(field.cardId).behavior?.firstGearActivationEnergyDiscount ?? 0)
              : 0),
          0,
        )
      : 0;
  const baseCost = ability.cost ?? { energy: 0, power: 0, domains: [] };
  pay(
    state,
    player,
    {
      ...baseCost,
      energy: Math.max(
        0,
        (payments.ignoreBase ? 0 : baseCost.energy) +
          repeatEnergy(state, player, finalized.costs) -
          payments.energy -
          activatedEnergyDiscount(state, ability, targets, player, source) -
          firstGearDiscount -
          (choiceDiscount - discountPower),
      ),
      power: Math.max(
        0,
        (payments.ignoreBase ? 0 : baseCost.power) - payments.power - discountPower,
      ),
    },
    hasCardKind(definition(card), "gear") ? "gear" : undefined,
    deflectCost(state, player, targets),
    action.power,
    finalized.costs.flatMap((entry) =>
      Array.from({ length: entry.cost.power }, () => entry.cost.domains),
    ),
    action.energyPayment,
    hasCardKind(definition(activatedSource), "unit"),
  );
  const { paidMight, paidCards, paidCardEnergy } = payCardCosts(
    state,
    player,
    source,
    payments.payments,
    action.costOrder,
    ability.exhaust,
    ability.xpCost,
    targets,
  );
  if (hasCardKind(definition(activatedSource), "gear"))
    state.players[player].gearAbilitiesFinalizedThisTurn =
      (state.players[player].gearAbilitiesFinalizedThisTurn ?? 0) + 1;
  if (ability.oncePerTurn) (card.usedAbilities ??= []).push(usageId);
  const item: ChainItem = {
    paidMight,
    paidCards,
    paidCardEnergy,
    activatedSource,
    activatedBaseEnergy: baseCost.energy,
    id: `chain:${state.nextId++}`,
    controller: player,
    source,
    ability: finalizeAbility(template, action, payments.effects).ability,
    targets,
    destinations,
  };
  finalizeNonSpellAbility(state, item, "action");
  if (animationExpired && !state.resolution) cleanup(state);
}
type PlayPrice = { energy: number; power: number };
type QuotePlay = (price: PlayPrice) => void;

export function previewPlayPrice(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "play" }>,
) {
  let price: PlayPrice | undefined;
  reduceAction(state, player, action, undefined, (value) => {
    price = value;
  });
  return price;
}

function playCard(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "play" }>,
  pending?: PendingPlay,
  quote?: QuotePlay,
): void {
  const card = owned(state, player, action.card);
  const def = definition(card);
  requireLegal(
    def.kind !== "spell" || !spellNameForbidden(state, player, def.name),
    "This spell name is forbidden",
  );
  requireLegal(def.token || !state.players[player].cannotPlay, "You cannot play cards this turn");
  requireLegal(
    def.kind !== "spell" || !state.players[player].cannotPlaySpells,
    "You cannot play spells this turn",
  );
  const behavior = playAbility(state, card);
  requireLegal(behavior, "Card behavior is not implemented");
  const discountOptions = optionalPlayDiscountChoices(state, player, card);
  const discountIds = action.playDiscounts ?? [];
  requireLegal(
    new Set(discountIds).size === discountIds.length &&
      discountIds.every((id) => discountOptions.some((option) => option.id === id)),
    "Invalid optional play discount",
  );
  const selectedPlayDiscounts = discountOptions.filter((option) => discountIds.includes(option.id));
  const discountPayments = action.playDiscountPayments ?? {};
  requireLegal(
    Object.keys(discountPayments).every((id) =>
      selectedPlayDiscounts.some(
        (entry) => entry.id === id && entry.discount.exhaustUnits !== undefined,
      ),
    ),
    "Unexpected optional discount payment",
  );
  const discountCardCosts: CardCost[] = [];
  const discountCardChoices: string[][] = [];
  for (const entry of selectedPlayDiscounts) {
    if (entry.discount.exhaust) {
      discountCardCosts.push({ type: "exhaust", amount: 1 });
      discountCardChoices.push([entry.source.id]);
    }
    if (entry.discount.exhaustUnits !== undefined) {
      discountCardCosts.push({
        type: "exhaust",
        amount: entry.discount.exhaustUnits,
        kinds: ["unit"],
      });
      discountCardChoices.push(discountPayments[entry.id] ?? []);
    }
  }

  const shownOffSnapshot = performShowOff(state, player, card, action.showOff);
  card.shownOff = shownOffSnapshot;
  const shownOff = shownOffSnapshot?.some((selection) => selection.length > 0);

  requireLegal(
    behavior.chooseTag
      ? !!action.chosenTag && tagChoices(behavior).includes(action.chosenTag)
      : action.chosenTag === undefined,
    "Invalid tag choice",
  );
  const allowance =
    action.allowance === undefined
      ? undefined
      : matchingPlayAllowances(state, player, card).find((entry) => entry.id === action.allowance);
  requireLegal(
    action.allowance === undefined || (!pending && allowance),
    "Unavailable play allowance",
  );
  const ignoreCost = pending?.ignoreCost ?? allowance?.ignoreCost;
  const ignoreAllCosts = ignoreCost === "all";
  const trashOptions = pending ? [] : trashPlayOptions(state, player, card);
  requireLegal(
    action.trashOption === undefined ||
      (Number.isInteger(action.trashOption) &&
        action.trashOption >= 0 &&
        action.trashOption < trashOptions.length),
    "Invalid trash play option",
  );
  const trashPermission = trashOptions[action.trashOption ?? 0];
  const fromTrashCost = trashPermission?.cost;
  const fromHidden = card.zone === "hidden" ? card.location : undefined;
  requireLegal(
    !fromHidden ||
      !units(state, other(player), fromHidden).some(
        (unit) => definition(unit).behavior?.passive === "forbidHiddenHere",
      ),
    "Hidden cards cannot be revealed at this battlefield",
  );
  requireLegal(
    (pending && card.zone === "chain" && card.id === pending.card) ||
      card.zone === "hand" ||
      card.zone === "champion" ||
      fromTrashCost ||
      canPlayBanished(state, player, card) ||
      fromHidden,
    "This card has no permission to be played from its current zone",
  );
  requireLegal(
    !fromHidden || (card.hiddenTurn !== undefined && card.hiddenTurn < state.turn),
    "Hidden cards cannot be played on the turn they were hidden",
  );
  requireLegal(["unit", "gear", "spell"].includes(def.kind), "This card cannot be played");
  const roosts =
    action.dragonRoost === undefined
      ? []
      : typeof action.dragonRoost === "string"
        ? [action.dragonRoost]
        : action.dragonRoost;
  requireLegal(
    new Set(roosts).size === roosts.length &&
      roosts.every((roost) => dragonRoostLocations(state, def).includes(roost)),
    "Invalid Dragon Roost payment",
  );
  if (roosts.length && pending)
    pending = {
      ...pending,
      locationRequirements: [
        ...(pending.locationRequirements ?? []),
        ...roosts,
        ...(fromHidden ? [fromHidden] : []),
      ],
    };
  const location = action.location ?? pending?.location ?? fromHidden ?? roosts[0] ?? base(player);
  requireLegal(
    !roosts.length ||
      pending ||
      requiredPlayLocations(state, player, def, [
        ...roosts,
        ...(fromHidden ? [fromHidden] : []),
      ]).includes(location),
    "Dragon Roost requires its battlefield",
  );
  const playTiming =
    fromHidden ||
    keyword(state, card, "quickDraw") > 0 ||
    ambushLocation(state, player, def, location)
      ? "reaction"
      : behavior.timing;
  if (!pending) assertTiming(state, player, playTiming);
  requireLegal(
    !pending || pendingPlayLocations(state, pending).includes(location),
    "The effect requires a particular play location",
  );
  requireLegal(
    !fromHidden ||
      def.kind === "spell" ||
      location === fromHidden ||
      roosts.includes(location) ||
      (def.kind === "unit" &&
        nextUnitAnyBattlefield(state, player) &&
        state.battlefields.some((field) => field.id === location)),
    "Hidden permanents enter their battlefield",
  );
  if (def.kind === "unit")
    requireLegal(
      pending
        ? pendingPlayLocations(state, pending).includes(location)
        : playLocations(state, player, def, roosts).includes(location),
      "Illegal location to play this unit",
    );
  if ((behavior.keywords?.deploy ?? 0) > 0)
    requireLegal(
      state.battlefields.some((field) => field.id === location),
      "Deploy requires a battlefield",
    );
  else if (hasCardKind(def, "gear") && !hasCardKind(def, "unit") && !fromHidden)
    requireLegal(location === base(player), "Gear enters your base");
  requireLegal(
    !action.accelerate || (behavior.keywords?.accelerate ?? 0) > 0,
    "Unit does not have Accelerate",
  );
  requireLegal(
    !action.payAdditional || behavior.additionalCost || behavior.additionalXpCost,
    "Card has no optional additional cost",
  );
  requireLegal(
    !action.payAdditional ||
      !behavior.additionalCost?.condition ||
      conditionMet(state, behavior.additionalCost.condition, player, card, location),
    "Optional additional cost condition is not met",
  );
  const additionalPower = action.additionalPower ?? 0;
  requireLegal(
    Number.isSafeInteger(additionalPower) &&
      additionalPower >= 0 &&
      (behavior.variablePowerCost || additionalPower === 0),
    "Invalid variable additional Power cost",
  );
  const source = sourceOf(card);
  const playOrigin = pending?.original ?? card;
  const template = bindPaymentTargets(
    state,
    chosenPlayAbility(
      behavior,
      action.payAdditional,
      !!fromHidden,
      playOrigin.zone === "hand",
      !!shownOff,
      additionalPower,
    ),
    action.costs,
  );
  requireLegal(
    def.kind === "spell" || !action.repeat?.length,
    "Repeat applies to spells and abilities",
  );
  const finalized = finalizeAbility(template, action);
  const ability = finalized.ability;
  const targets = bindTargets(state, ability, action.targets ?? [], player, source);
  const destinations = bindDestinations(
    state,
    { id: "pending", controller: player, source, ability, targets },
    action.destinations,
  );
  // Targeting precedes costs; failed finalization rolls back this whole action.
  if (def.kind === "spell") emitSpellTargets(state, player, card.id, targets);
  const printedCardCosts = [
    ...(behavior.cardCosts ?? []),
    ...(fromTrashCost?.cardCosts ?? []),
    ...finalized.cardCosts,
  ];
  requireLegal(
    (action.costs?.length ?? 0) <= printedCardCosts.length,
    "Unexpected card cost choices",
  );
  const waivedCosts = action.waivedCosts ?? [];
  requireLegal(
    (ignoreAllCosts || action.waivedCosts === undefined) &&
      new Set(waivedCosts).size === waivedCosts.length &&
      waivedCosts.every((index) => Number.isInteger(index) && printedCardCosts[index]?.optional),
    "Invalid waived optional costs",
  );
  requireLegal(
    !ignoreAllCosts || !(action.costs ?? []).some((ids) => ids.length),
    "Ignored costs do not use payment cards",
  );
  const payments = ignoreAllCosts
    ? {
        energy: 0,
        power: 0,
        ignoreBase: true,
        effects: printedCardCosts.flatMap((cost, index) =>
          !cost.optional || waivedCosts.includes(index) ? (cost.effects ?? []) : [],
        ),
        payments: [],
      }
    : prepareCardCosts(
        state,
        player,
        card,
        [...printedCardCosts, ...discountCardCosts],
        [
          ...printedCardCosts.map((_, index) => action.costs?.[index] ?? []),
          ...discountCardChoices,
        ],
      );
  const choiceDiscounts =
    def.kind === "spell" ? chosenSpellDiscounts(state, player, action.targets ?? []) : 0;
  const discountPower = action.discountPower ?? 0;
  requireLegal(
    Number.isInteger(discountPower) && discountPower >= 0 && discountPower <= choiceDiscounts,
    "Invalid Energy-or-Power discount allocation",
  );
  const optional = optionalPlayCosts(state, player, behavior, def.domains, action, finalized.costs);
  const alternate = behavior.alternateCost;
  requireLegal(
    !action.alternateCost || (alternate && conditionMet(state, alternate.condition, player, card)),
    "Alternate cost is not available",
  );
  const baseCost =
    action.alternateCost && alternate
      ? alternate.cost
      : (pending?.cost ?? fromTrashCost ?? def.cost);
  const spellModifiers =
    def.kind === "spell"
      ? board(state).flatMap((source) =>
          source.attachedTo
            ? []
            : rulesTextInstances(state, source).flatMap(({ behavior }) =>
                (behavior.spellCostModifiers ?? []).filter(
                  (modifier) =>
                    (modifier.relation === "friendly") === (source.controller === player) &&
                    conditionMet(
                      state,
                      modifier.condition,
                      source.controller,
                      source,
                      source.location,
                    ),
                ),
              ),
        )
      : [];
  const spellEnergyIncrease = spellModifiers.reduce(
    (sum, modifier) => sum + Math.max(0, modifier.energy ?? 0),
    0,
  );
  const spellPowerIncrease = spellModifiers.reduce(
    (sum, modifier) => sum + Math.max(0, modifier.power ?? 0),
    0,
  );
  const battlefieldTargetDiscount =
    def.kind === "spell"
      ? state.battlefields.reduce((sum, field) => {
          const discount =
            getGameplayCard(field.cardId).behavior?.friendlyUnitTargetSpellPowerDiscount ?? 0;
          const qualifies = targets.some((group) =>
            group.some((ref) => {
              const target = state.cards[ref.id];
              return (
                target &&
                target.version === ref.version &&
                target.zone === "board" &&
                target.controller === player &&
                target.location === field.id &&
                hasCardKind(definition(target), "unit")
              );
            }),
          );
          return sum + (qualifies ? discount : 0);
        }, 0)
      : 0;
  const spellPowerDiscount = spellModifiers.reduce(
    (sum, modifier) => sum + Math.max(0, -(modifier.power ?? 0)),
    battlefieldTargetDiscount,
  );
  const showdown = state.showdown;
  const combatCostSources =
    def.kind === "spell" && showdown?.combat
      ? board(state).flatMap((source) =>
          source.location === showdown.location
            ? Array.from({ length: passiveCount(state, source, "combatSpellCosts") }, () => source)
            : [],
        )
      : [];
  const friendlyCombatDiscount = combatCostSources.filter(
    (source) => source.controller === player,
  ).length;
  const enemyCombatIncrease = combatCostSources.length - friendlyCombatDiscount;
  let energy =
    (fromHidden || payments.ignoreBase || ignoreCost ? 0 : baseCost.energy) +
    optional.energy +
    spellEnergyIncrease +
    enemyCombatIncrease +
    (def.kind === "unit" && !def.token ? (state.players[player].nonTokenUnitCostIncrease ?? 0) : 0);
  for (const modifier of spellModifiers)
    if ((modifier.energy ?? 0) < 0)
      energy = Math.min(
        energy,
        Math.max(modifier.minimumEnergy ?? 0, energy + (modifier.energy ?? 0)),
      );
  for (let i = 0; i < friendlyCombatDiscount; i++)
    energy = Math.min(energy, Math.max(1, energy - 1));
  // Apply floored discounts first; later discounts can legally reduce below their floor (356.4.e).
  if (behavior.discount === "playedCardsMinimumOne")
    energy = Math.min(energy, Math.max(1, energy - state.players[player].finalized));
  for (const ally of board(state, player)) {
    for (const text of rulesTextInstances(state, ally)) {
      const passive = !ally.attachedTo && text.behavior.passive;
      const discount =
        passive === "spellDiscount" &&
        def.kind === "spell" &&
        state.battlefields.some((field) => field.id === ally.location)
          ? 1
          : passive === "flowSpellDiscount" &&
              def.kind === "spell" &&
              playOrigin.zone === "trash" &&
              playOrigin.owner === player &&
              keyword(state, playOrigin, "flow") > 0
            ? 2
            : passive === "dragonDiscount" && tags(state, card).includes("Dragon")
              ? 2
              : 0;
      if (discount) energy = Math.min(energy, Math.max(1, energy - discount));
    }
  }
  const xpDiscount = (behavior.xpDiscounts ?? []).reduce<{
    minimum: number;
    energy: number;
    power?: number;
  }>(
    (best, tier) =>
      (state.players[player].xp ?? 0) >= tier.minimum && tier.minimum > best.minimum ? tier : best,
    { minimum: -1, energy: 0, power: 0 },
  );
  const conditionalDiscounts = (behavior.conditionalCostDiscounts ?? []).filter((discount) =>
    conditionMet(state, discount.condition, player, card),
  );
  energy -= conditionalDiscounts.reduce((sum, discount) => sum + discount.energy, 0);
  energy -= xpDiscount.energy;
  energy -= selectedPlayDiscounts.reduce((sum, entry) => sum + entry.discount.energy, 0);
  for (const discount of behavior.conditionalEnergyDiscounts ?? [])
    if (conditionMet(state, discount.condition, player, card)) energy -= discount.amount;
  const chosenTagDiscount = behavior.chosenTagEnergyDiscount;
  if (
    chosenTagDiscount &&
    targets.flat().some((ref) => {
      const chosen = state.cards[ref.id];
      return (
        chosen &&
        chosen.version === ref.version &&
        tags(state, chosen).some((tag) => chosenTagDiscount.tags.includes(tag))
      );
    })
  )
    energy -= chosenTagDiscount.amount;
  if (action.payAdditional) energy -= behavior.additionalXpCost?.energyDiscount ?? 0;
  energy -= choiceDiscounts - discountPower;
  if (hasCardKind(def, "unit"))
    energy -= (state.players[player].nextUnitPlays ?? []).reduce(
      (sum, entry) => sum + entry.energyDiscount,
      0,
    );
  if (def.kind === "spell") energy -= state.players[player].nextSpellDiscount ?? 0;
  const cardDiscounts = (state.players[player].nextCardDiscounts ?? []).filter(
    (discount) => !def.token && (!pending || pending.order > discount.afterOrder),
  );
  energy -= cardDiscounts.reduce((sum, discount) => sum + discount.energy, 0);
  const costBattlefield = state.battlefields.find((field) => field.id === location);
  if (
    costBattlefield &&
    state.turnPlayer === player &&
    (hasCardKind(def, "unit") || hasCardKind(def, "gear")) &&
    !state.players[player].unitOrGearFinalizationLocations?.includes(location)
  )
    energy -=
      getGameplayCard(costBattlefield.cardId).behavior?.firstUnitOrGearPlayEnergyDiscount ?? 0;
  if (
    hasCardKind(def, "gear") &&
    !def.token &&
    !(state.players[player].nonTokenGearPlayedThisTurn ?? 0)
  )
    energy -= state.battlefields.filter(
      (field) =>
        field.controller === player &&
        getGameplayCard(field.cardId).behavior?.passive === "firstGearDiscount",
    ).length;
  if (
    behavior.discount === "outsideHand2" &&
    (playOrigin.zone !== "hand" || playOrigin.owner !== player)
  )
    energy -= 2;
  if (behavior.discount === "legion2" && conditionMet(state, "legion", player, card)) energy -= 2;
  if (
    behavior.discount === "enemyNearVictory" &&
    state.players[other(player)].points >= victoryScore(state) - 3
  )
    energy -= 2;
  if (
    behavior.discount === "enemyDied" &&
    (state.players[other(player)].unitsDiedThisTurn ?? 0) > 0
  )
    energy -= 2;
  if (
    behavior.discount === "friendlyMech" &&
    units(state, player).some((unit) => tags(state, unit).includes("Mech"))
  )
    energy -= 2;
  if (typeof behavior.discount === "object" && "exhaustedUnits" in behavior.discount)
    energy -=
      behavior.discount.exhaustedUnits * units(state, player).filter((unit) => !unit.ready).length;
  if (behavior.discount === "controlledGear")
    energy -= board(state, player).filter((card) => hasCardKind(definition(card), "gear")).length;
  if (behavior.discount === "mightyUnitsTwo")
    energy -= 2 * units(state, player).filter((unit) => might(state, unit) >= 5).length;
  const holdDiscount =
    behavior.discount === "holdPoints" ? (state.players[player].holdPointsThisTurn ?? 0) : 0;
  energy -= 2 * holdDiscount;
  if (behavior.discount === "trash") energy -= state.players[player].trash.length;
  if (typeof behavior.discount === "object" && "conqueredBattlefieldsThisTurn" in behavior.discount)
    energy -=
      behavior.discount.conqueredBattlefieldsThisTurn *
      new Set(state.players[player].conqueredThisTurn ?? []).size;
  if (typeof behavior.discount === "object" && "sameNameInTrash" in behavior.discount)
    energy -=
      behavior.discount.sameNameInTrash *
      state.players[player].trash.filter(
        (id) => definition(state.cards[id]).name === definition(card).name,
      ).length;
  if (behavior.discount === "highestMight")
    energy -= Math.max(0, ...units(state, player).map((card) => might(state, card)));
  const printedPower =
    fromHidden || payments.ignoreBase || ignoreCost === "base" || ignoreAllCosts
      ? 0
      : baseCost.power;
  const powerDiscount =
    (hasCardKind(def, "unit")
      ? (state.players[player].nextUnitPlays ?? []).reduce(
          (sum, entry) => sum + entry.powerDiscount,
          0,
        )
      : 0) +
    selectedPlayDiscounts.reduce((sum, entry) => sum + entry.discount.power, 0) +
    cardDiscounts.reduce((sum, discount) => sum + discount.power, 0) +
    spellPowerDiscount +
    payments.power +
    holdDiscount +
    friendlyCombatDiscount +
    discountPower +
    (xpDiscount.power ?? 0) +
    conditionalDiscounts.reduce((sum, discount) => sum + discount.power, 0);
  const showdownField = state.battlefields.find((field) => field.id === state.showdown?.location);
  const reactionPowerIncrease =
    inShowdown(state) && showdownField && playTiming === "reaction"
      ? (getGameplayCard(showdownField.cardId).behavior?.showdownReactionPowerIncrease ?? 0)
      : 0;
  const additionalPowerRequirements = [
    ...optional.power,
    ...Array.from({ length: additionalPower }, () => []),
    ...Array.from(
      { length: enemyCombatIncrease + spellPowerIncrease + reactionPowerIncrease },
      () => [],
    ),
  ];
  // Total-cost discounts also reduce Repeat, cost increases, and Deflect (356.4.f).
  const remainingDiscount = Math.max(0, powerDiscount - printedPower);
  const deflect = Math.max(
    0,
    (behavior.ignoreDeflectCost ? 0 : deflectCost(state, player, targets)) -
      Math.max(0, remainingDiscount - additionalPowerRequirements.length),
  );
  const paidEnergy = ignoreAllCosts
    ? 0
    : Math.max(0, energy - payments.energy - (pending?.energyDiscount ?? 0));
  const paidPower = ignoreAllCosts ? 0 : Math.max(0, printedPower - powerDiscount);
  const extraPower = ignoreAllCosts ? [] : additionalPowerRequirements.slice(remainingDiscount);
  quote?.({
    energy: paidEnergy,
    power: paidPower + (ignoreAllCosts ? 0 : deflect) + extraPower.length,
  });
  pay(
    state,
    player,
    {
      ...baseCost,
      energy: paidEnergy,
      power: paidPower,
    },
    def.kind === "spell" ? "spell" : hasCardKind(def, "gear") ? "gear" : undefined,
    ignoreAllCosts ? 0 : deflect,
    action.power,
    extraPower,
    action.energyPayment,
    hasCardKind(def, "unit"),
    hasCardKind(def, "unit") || hasCardKind(def, "gear"),
  );
  for (const entry of selectedPlayDiscounts)
    if (entry.discount.oncePerTurn !== false)
      (entry.source.usedAbilities ??= []).push(entry.ability);
  // Optional non-resource payments qualify just like optional resource costs.
  // A replaced payment still counts as paid (Core 357.2.a).
  const additionalCostPaid =
    !!action.payAdditional ||
    waivedCosts.length > 0 ||
    discountCardCosts.length > 0 ||
    payments.payments.some(
      ({ cost, ids }, index) =>
        index < (behavior.cardCosts?.length ?? 0) && cost.optional && ids.length > 0,
    );
  const {
    paidMight,
    paidCards,
    paidCardEnergy,
    playLocations: paidLocations,
  } = payCardCosts(
    state,
    player,
    sourceOf(card),
    payments.payments,
    action.costOrder,
    false,
    ignoreAllCosts ? 0 : template.xpCost,
    targets,
  );
  // Costs can remove the last unit granting an Ambush location. Recheck before entry;
  // independent ordinary/effect permissions can still keep that location valid (822.3).
  if (def.kind === "unit")
    requireLegal(
      pending
        ? pendingPlayLocations(state, pending, paidLocations).includes(location)
        : playLocations(state, player, def, [...paidLocations, ...roosts]).includes(location),
      "Unit play location is no longer valid after costs",
    );
  if (allowance) {
    state.players[player].playAllowances = state.players[player].playAllowances?.filter(
      (entry) => entry.id !== allowance.id,
    );
    event(state, { type: "playAllowanceUsed", player, card: card.id, source: allowance.source.id });
  }
  if (state.showdown) state.showdown.passes = 0;
  recordPermanentFinalization(state, card, location);
  if (!def.token) {
    if (cardDiscounts.length)
      state.players[player].nextCardDiscounts = state.players[player].nextCardDiscounts?.filter(
        (discount) => !cardDiscounts.includes(discount),
      );
    const kinds = (state.players[player].finalizedKinds ??= []);
    for (const kind of def.kinds ?? [def.kind]) if (!kinds.includes(kind)) kinds.push(kind);
    state.players[player].finalized++;
    (state.players[player].finalizedCards ??= []).push(card.id);
  }
  if (def.kind === "spell")
    state.players[player].maximumSpellEnergySpentThisTurn = Math.max(
      state.players[player].maximumSpellEnergySpentThisTurn ?? 0,
      paidEnergy,
    );

  const playedFrom = playOrigin.zone;
  if (pending?.replayingResolution) {
    requireLegal(state.resolution?.item.spell === card.id, "Missing resolving spell replay");
    state.resolution.playedSpellSnapshot = structuredClone(pending.original);
    card.version++;
    // Own execution supersedes the old spell's departure replacements (391.3.a).
    card.banishOnChainExit = undefined;
    card.recycleOnChainExit = undefined;
  }
  relocate(state, card, "chain");
  card.playedFrom = playedFrom;
  if (def.kind === "spell")
    (state.players[player].finalizedSpells ??= []).push({ id: card.id, version: card.version });
  card.fromHidden = fromHidden;
  if (def.kind !== "spell") {
    if (!def.token) state.players[player].played++;
    const playBatch = enter(
      state,
      card,
      location,
      action.accelerate || pending?.tokenEntry?.ready || false,
      fromHidden,
      additionalCostPaid,
      !!pending?.tokenEntry?.exhausted && !action.accelerate,
      action.chosenTag,
      playedFrom,
      shownOffSnapshot,
      paidCardEnergy,
    );
    emitAfterPlay(state, card, pending?.afterPlay, playBatch);
    emitTargets(state, player, sourceOf(card), targets);
    const effects = [...ability.effects, ...payments.effects];
    if (effects.length) {
      state.resolution = {
        item: {
          id: `resolution:${state.nextId++}`,
          paidMight,
          paidCards,
          controller: player,
          source: sourceOf(card),
          ability: { ...ability, effects },
          targets,
          destinations,
        },
        remaining: effects,
      };
      resolveEffects(state);
    }
    state.passes = 0;
    if (state.chain.length) state.priority = state.chain.at(-1)!.controller;
    if (!pending && state.showdown && !state.chain.length) {
      state.showdown.focus = other(state.showdown.focus);
      state.priority = state.showdown.focus;
    }
  } else {
    if (pending?.recycleAfter) card.recycleOnChainExit = player;
    if (pending?.banishAfter || (fromTrashCost && trashPermission?.banishAfter))
      card.banishOnChainExit = player;
    const bonusDamage = state.players[player].nextSpellDamage ?? 0;
    state.players[player].nextSpellDamage = 0;
    state.players[player].nextSpellRepeat = 0;
    state.players[player].nextSpellDiscount = 0;
    pushChain(
      state,
      {
        id: `chain:${state.nextId++}`,
        controller: player,
        source: { ...sourceOf(card), location: fromHidden, shownOff: shownOffSnapshot },
        paidMight,
        paidCards,
        paidCardEnergy,
        ability: {
          ...finalizeAbility(template, action, payments.effects).ability,
          timing: playTiming,
        },
        ...(template.repeat?.length || template.modes?.length
          ? {
              choiceTemplate: { ...template, effects: [...template.effects, ...payments.effects] },
              repeat: action.repeat ?? [],
              modes: action.modes,
            }
          : {}),
        targets,
        destinations,
        spell: card.id,
        spellReplay: pending?.spellReplay,
        spellPayment: { player, energy: paidEnergy },
        afterPlay: pending?.afterPlay,
        bonusDamage,
        additionalCostPaid,
      },
      "action",
    );
  }
  cleanup(state);
}
function perform(state: GameState, player: PlayerId, action: Action, quote?: QuotePlay): void {
  requireLegal(!state.roundEnd?.reached, "The timed round has reached its turn limit");
  requireLegal(!state.winner, "The game is finished");
  if (action.type === "concede") {
    state.winner = other(player);
    state.phase = "finished";
    state.prompt = undefined;
    event(state, { type: "conceded", player });
    return;
  }
  if (state.phase === "mulligan") {
    requireLegal(state.mulligans.length < 2, "Opening setup is complete; wait for the round clock");
    requireLegal(
      action.type === "mulligan" && state.priority === player,
      "Mulligans resolve in turn order",
    );
    requireLegal(
      action.cards.length <= 2 &&
        new Set(action.cards).size === action.cards.length &&
        action.cards.every((id) => state.players[player].hand.includes(id)),
      "Choose up to two different cards from your hand",
    );
    for (const id of action.cards) relocate(state, state.cards[id], "banished");
    draw(state, player, action.cards.length);
    for (const id of shuffle(state, action.cards)) relocate(state, state.cards[id], "deck");
    // Public replacement count lets presentation distinguish a mulligan from turn draws.
    // Do not include the returned private card IDs in this observation.
    if (action.cards.length)
      event(state, { type: "handReplaced", player, amount: action.cards.length });
    state.mulligans.push(player);
    state.priority = other(player);
    if (state.mulligans.length === 2 && !state.awaitingRoundStart) startTurn(state);
    return;
  }
  if (
    (state.prompt?.type === "targets" ||
      state.prompt?.type === "finalizePlay" ||
      state.prompt?.type === "payPower" ||
      state.prompt?.type === "payEnergy" ||
      state.prompt?.type === "effectPayment" ||
      state.prompt?.type === "equipPayment" ||
      state.prompt?.type === "replacementPayment") &&
    state.prompt.player === player &&
    action.type === "rune"
  ) {
    useRune(state, player, action);
    return;
  }
  if (
    (state.prompt?.type === "targets" ||
      state.prompt?.type === "finalizePlay" ||
      state.prompt?.type === "payPower" ||
      state.prompt?.type === "payEnergy" ||
      state.prompt?.type === "effectPayment" ||
      state.prompt?.type === "equipPayment" ||
      state.prompt?.type === "replacementPayment") &&
    state.prompt.player === player &&
    action.type === "activate"
  ) {
    activateAbility(state, player, action, true);
    return;
  }
  if (state.prompt) {
    requireLegal(state.prompt.player === player, "Another player must answer the pending choice");
    const prompt = state.prompt;
    if (
      prompt.type === "harmReplacement" ||
      prompt.type === "deathReplacement" ||
      prompt.type === "damageReplacement" ||
      prompt.type === "replacementPayment"
    )
      throw new IllegalAction("Replacement decision requires its suspended action");
    if (prompt.type === "spellChoices") {
      requireLegal(
        action.type === "keepChoices" || action.type === "remakeChoices",
        "Keep or remake the spell's choices",
      );
      const item = state.chain.find((entry) => entry.id === prompt.chainItem);
      requireLegal(
        item?.spell && item.controller === player,
        "The chosen spell is no longer available",
      );
      if (action.type === "remakeChoices") {
        const ability = item.choiceTemplate
          ? finalizeAbility(item.choiceTemplate, { repeat: item.repeat, modes: action.modes })
              .ability
          : item.ability;
        requireLegal(item.choiceTemplate || !action.modes?.length, "Spell has no modes");
        const targets = bindTargets(
          state,
          ability,
          action.targets,
          player,
          item.source,
          item.bonusDamage ?? 0,
        );
        const destinations = bindDestinations(
          state,
          { ...item, ability, targets },
          action.destinations,
        );
        item.ability = ability;
        item.modes = action.modes;
        item.targets = targets;
        item.destinations = destinations;
        emitSpellTargets(state, player, item.spell, targets);
        event(state, { type: "choicesChanged", player, card: item.spell });
      }
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "equipPayment") {
      requireLegal(action.type === "payEquip", "Pay or decline the Equip cost");
      if (action.pay) {
        const gear = state.cards[prompt.gear.id],
          unit = state.cards[prompt.unit.id];
        requireLegal(
          gear?.zone === "board" &&
            gear.version === prompt.gear.version &&
            unit?.zone === "board" &&
            unit.version === prompt.unit.version,
          "The Equipment or unit is no longer on the board",
        );
        const option = prompt.options.find((option) => option.ability === action.ability);
        requireLegal(option, "Choose an available Equip cost");
        const source = sourceOf(gear);
        const payments = prepareCardCosts(state, player, source, option.cardCosts, action.costs);
        pay(
          state,
          player,
          {
            ...option.cost,
            energy: Math.max(0, (payments.ignoreBase ? 0 : option.cost.energy) - payments.energy),
            power: Math.max(0, (payments.ignoreBase ? 0 : option.cost.power) - payments.power),
          },
          undefined,
          0,
          action.power,
          [],
          action.energyPayment,
        );
        payCardCosts(
          state,
          player,
          source,
          payments.payments,
          action.costOrder,
          option.exhaust,
          option.xpCost,
          [[prompt.unit]],
        );
        event(state, { type: "equipCostPaid", player, card: gear.id, source: unit.id });
        // Costs may kill a participant. Never attach its departed or replacement incarnation.
        if (gear.version === prompt.gear.version && unit.version === prompt.unit.version)
          attach(state, gear, unit, player);
      }
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "effectPayment") {
      requireLegal(action.type === "payEffect", "Pay or decline the resolving effect's cost");
      requireLegal(state.resolution, "No effect is resolving");
      if (action.pay) {
        pay(
          state,
          player,
          prompt.cost,
          !prompt.movement &&
            hasCardKind(getGameplayCard(state.resolution.item.source.cardId), "gear")
            ? "gear"
            : undefined,
          0,
          action.power,
          [],
          action.energyPayment,
        );
        if (prompt.xpCost) spendXp(state, player, prompt.xpCost);
      }
      state.resolution.remaining.unshift(...(action.pay ? prompt.effects : prompt.otherwise));
      event(state, {
        type: "effectPayment",
        player,
        paid: action.pay,
        cost: prompt.cost,
        xpCost: prompt.xpCost,
        source: state.resolution.item.source.id,
      });
      state.prompt = undefined;
      if (prompt.movement) completeMovementPayment(state, prompt.movement, action.pay);
      return;
    }
    if (prompt.type === "payEnergy") {
      requireLegal(
        action.type === "payEnergy" && Number.isSafeInteger(action.amount) && action.amount >= 0,
        "Choose a nonnegative integer Energy payment",
      );
      requireLegal(state.resolution, "No effect is resolving");
      pay(
        state,
        player,
        { energy: action.amount, power: 0, domains: [] },
        undefined,
        0,
        undefined,
        [],
        action.energyPayment,
      );
      (state.resolution.payments ??= {})[prompt.key] = action.amount;
      event(state, {
        type: "energyPaid",
        player,
        amount: action.amount,
        source: state.resolution.item.source.id,
      });
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "payPower") {
      requireLegal(
        action.type === "payPower" && Number.isSafeInteger(action.amount) && action.amount >= 0,
        "Choose a nonnegative integer Power payment",
      );
      requireLegal(state.resolution, "No effect is resolving");
      // This is a cost within instructions, not the cost of playing a spell (204.3).
      pay(
        state,
        player,
        { energy: 0, power: action.amount, domains: [] },
        hasCardKind(getGameplayCard(state.resolution.item.source.cardId), "gear")
          ? "gear"
          : undefined,
        0,
        action.power,
      );
      (state.resolution.payments ??= {})[prompt.key] = action.amount;
      event(state, {
        type: "powerPaid",
        player,
        amount: action.amount,
        source: state.resolution.item.source.id,
      });
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "playOrder") {
      requireLegal(
        action.type === "chooseCards" &&
          action.order === undefined &&
          action.cards.length === prompt.cards.length &&
          new Set(action.cards).size === prompt.cards.length &&
          action.cards.every((id) => prompt.cards.includes(id)),
        "Order every pending play exactly once",
      );
      requireLegal(state.resolution, "Missing multi-card play resolution");
      state.resolution.playOrder = [...action.cards];
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "finalizePlay") {
      if (action.type === "cancelPlay") {
        // Players may decline to spend Energy or Power on an instructed play.
        // A legal finalization requiring only non-resource costs is still mandatory.
        for (const choice of pendingPlayChoices(state, prompt.pending)) {
          const trial = structuredClone(state);
          trial.prompt = undefined;
          let mandatory = false;
          try {
            let requiresResources = false;
            playCard(trial, player, choice, prompt.pending, (price) => {
              requiresResources = price.energy > 0 || price.power > 0;
            });
            mandatory = !requiresResources;
          } catch (error) {
            if (!(error instanceof IllegalAction)) throw error;
          }
          requireLegal(
            !mandatory,
            "This pending card can finalize without spending Energy or Power",
          );
        }
        cancelPendingPlay(state, prompt.pending);
      } else {
        requireLegal(
          action.type === "play" && action.card === prompt.pending.card,
          "Finalize the pending card",
        );
        state.prompt = undefined;
        playCard(state, player, action, prompt.pending, quote);
      }
      state.pendingPlays!.shift();
      return;
    }
    if (prompt.type === "splitDamage") {
      requireLegal(action.type === "assignSplitDamage", "Allocate the resolving split damage");
      finishSplitDamage(state, action.allocations);
      return;
    }
    if (prompt.type === "triggerSubject") {
      requireLegal(
        action.type === "chooseCards" && action.order === undefined && action.cards.length === 1,
        "Choose one simultaneous event for the trigger",
      );
      const trigger = state.triggers[0];
      const subject = trigger?.subjectChoices?.find((ref) => ref.id === action.cards[0]);
      requireLegal(
        trigger?.id === prompt.trigger && subject,
        "Choose an eligible trigger instance",
      );
      trigger.subject = subject;
      trigger.subjectChoices = undefined;
      event(state, { type: "selected", player, card: subject.id });
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "recycleOrder") {
      requireLegal(
        action.type === "chooseCards" && action.order === undefined,
        "Order the recycled runes with chooseCards",
      );
      finishRecycleOrder(state, action.cards);
      return;
    }
    if (prompt.type === "selectCards") {
      requireLegal(action.type === "chooseCards", "Choose cards for the resolving effect");
      requireLegal(
        action.order === undefined &&
          action.cards.length >= prompt.min &&
          action.cards.length <= prompt.max &&
          new Set(action.cards).size === action.cards.length &&
          action.cards.every((id) => prompt.options.includes(id)),
        "Invalid resolution selection",
      );
      requireLegal(state.resolution, "No effect is resolving");
      (state.resolution.selections ??= {})[prompt.key] = action.cards.map((id) => ({
        id,
        version: state.cards[id].version,
      }));
      if (prompt.public)
        for (const card of action.cards) event(state, { type: "selected", player, card });
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "inspectReplacement") {
      requireLegal(action.type === "inspectReplacement", "Choose an inspection replacement");
      inspectReplacement(state, action.card, action.decision);
      return;
    }
    if (prompt.type === "inspectDeck") {
      requireLegal(action.type === "chooseCards", "Choose from the inspected cards");
      finishInspection(state, prompt, action.cards, action.order);
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "targetSubset") {
      requireLegal(
        action.type === "chooseTargetSubset",
        "Choose a legal subset of the original targets",
      );
      const resolution = state.resolution;
      requireLegal(resolution, "No effect is resolving");
      requireLegal(
        maximalTargetSubset(state, resolution.item.ability, prompt.targets, action.targets),
        "Choose a maximal legal subset of the original targets",
      );
      resolution.item.targets = resolution.item.targets.map((refs, index) =>
        refs.filter((ref) => action.targets[index].includes(ref.id)),
      );
      resolution.targetGroupsChecked = true;
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "choice") {
      requireLegal(
        action.type === "chooseOption" &&
          Number.isInteger(action.option) &&
          prompt.options[action.option],
        "Choose an available option",
      );
      requireLegal(state.resolution, "No effect is resolving");
      state.resolution.remaining.unshift(...prompt.options[action.option].effects);
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "showdown") {
      requireLegal(
        action.type === "chooseLocation" && prompt.locations.includes(action.location),
        "Choose a staged showdown",
      );
      const field = state.battlefields.find((field) => field.id === action.location)!;
      state.prompt = undefined;
      startShowdown(state, field.id, field.contested!);
      return;
    }
    if (prompt.type === "token") {
      requireLegal(
        action.type === "chooseLocation" &&
          prompt.locations.includes(action.location) &&
          unitPlayAllowed(state, player, getGameplayCard(prompt.cardId), action.location),
        "Choose a legal token location",
      );
      state.prompt = undefined;
      if (prompt.createSource !== undefined) {
        createPermanentAt(
          state,
          player,
          prompt.cardId,
          action.location,
          prompt.ready,
          prompt.createSource,
          prompt.creationDuration,
        );
        return;
      }
      for (let i = 0; i < (prompt.amount ?? 1); i++) {
        for (const tokenId of replaceUnitTokens(state, player, prompt.cardId, action.location)) {
          const card = createInstance(state, tokenId, player, "banished");
          enter(state, card, action.location, prompt.ready, undefined, false, prompt.exhausted);
          if (prompt.remember) {
            requireLegal(state.resolution, "No token instruction is resolving");
            ((state.resolution.selections ??= {})[prompt.remember] ??= []).push({
              id: card.id,
              version: card.version,
            });
          }
        }
      }
      return;
    }
    if (prompt.type === "orderTriggers") {
      requireLegal(
        action.type === "orderTriggers" &&
          action.ids.length === prompt.ids.length &&
          new Set(action.ids).size === action.ids.length &&
          action.ids.every((id) => prompt.ids.includes(id)),
        "Order each pending trigger once",
      );
      const ordered = action.ids.map((id) => state.triggers.find((trigger) => trigger.id === id)!);
      state.triggers = [
        ...ordered,
        ...state.triggers.filter((trigger) => !action.ids.includes(trigger.id)),
      ];
      state.orderedTriggers.push(...action.ids);
      state.prompt = undefined;
      return;
    }
    if (prompt.type === "targets") {
      requireLegal(action.type === "chooseTargets", "Choose the trigger's targets");
      const { trigger } = prompt;
      if (
        action.payCost === false &&
        (trigger.ability.optional ||
          trigger.ability.cost ||
          trigger.ability.xpCost ||
          trigger.ability.exhaust ||
          trigger.ability.cardCosts?.length)
      ) {
        state.triggers.shift();
        state.prompt = undefined;
        return;
      }
      if (trigger.ability.modesOncePerTurn) {
        const available = availableTriggerModes(state, trigger);
        requireLegal(
          action.modes &&
            new Set(action.modes).size === action.modes.length &&
            action.modes.every((mode) => available.includes(mode)),
          "This mode was already chosen this turn",
        );
      }
      const template = bindPaymentTargets(state, trigger.ability, action.costs);
      const finalized = finalizeAbility(template, action);
      const targets = bindTargets(state, finalized.ability, action.targets, player, trigger.source);
      const destinations = bindDestinations(
        state,
        { ...trigger, ability: finalized.ability, targets },
        action.destinations,
      );
      const extra = deflectCost(state, player, targets);
      if (action.payCost === false) {
        requireLegal(extra > 0, "A mandatory free trigger cannot be declined");
        state.triggers.shift();
        state.prompt = undefined;
        return;
      }
      const animationExpired = emitTargets(
        state,
        player,
        trigger.source,
        targets,
        false,
        finalized.ability,
      );
      const payments = prepareCardCosts(
        state,
        player,
        trigger.source,
        [...(trigger.ability.cardCosts ?? []), ...finalized.cardCosts],
        action.costs,
      );
      const cost = trigger.ability.cost ?? { energy: 0, power: 0, domains: [] };
      pay(
        state,
        player,
        {
          ...cost,
          energy: Math.max(
            0,
            cost.energy + repeatEnergy(state, player, finalized.costs) - payments.energy,
          ),
          power: Math.max(0, cost.power - payments.power),
        },
        hasCardKind(getGameplayCard(trigger.source.cardId), "gear") ? "gear" : undefined,
        extra,
        action.power,
        finalized.costs.flatMap((entry) =>
          Array.from({ length: entry.cost.power }, () => entry.cost.domains),
        ),
        action.energyPayment,
      );
      const { paidMight, paidCards, paidCardEnergy } = payCardCosts(
        state,
        player,
        trigger.source,
        payments.payments,
        action.costOrder,
        trigger.ability.exhaust,
        trigger.ability.xpCost,
        targets,
      );
      performTrigger(state, trigger);
      if (trigger.ability.modesOncePerTurn) {
        requireLegal(
          trigger.abilityId !== undefined && action.modes,
          "Missing modal ability identity",
        );
        (state.chosenTriggerModes ??= []).push({
          source: { id: trigger.source.id, version: trigger.source.version },
          ability: trigger.abilityId,
          turn: state.turn,
          modes: [...action.modes],
        });
      }
      state.triggers.shift();
      state.prompt = undefined;
      finalizeNonSpellAbility(
        state,
        {
          ...trigger,
          paidMight,
          paidCards,
          paidCardEnergy,
          ability: finalizeAbility(template, action, payments.effects).ability,
          targets,
          destinations,
        },
        "trigger",
      );
      if (animationExpired && !state.resolution) cleanup(state);
      return;
    }
    if (prompt.type === "damage") {
      requireLegal(action.type === "assignDamage", "Assign combat damage");
      assignDamage(state, player, action.order);
      return;
    }
    requireLegal(action.type === "chooseCards", "Choose cards to resolve the effect");
    requireLegal(
      action.cards.length >= prompt.min &&
        action.cards.length <= prompt.max &&
        (prompt.reason === "spendBuff"
          ? canSpendBuffs(state, player, action.cards)
          : new Set(action.cards).size === action.cards.length) &&
        action.cards.every((id) => prompt.options.includes(id)),
      "Invalid card selection",
    );
    if (prompt.remember && state.resolution)
      rememberCards(
        state,
        state.resolution,
        prompt.remember,
        action.cards.map((id) => state.cards[id]),
      );
    if (prompt.reason === "discard")
      discard(
        state,
        action.cards.map((id) => state.cards[id]),
      );
    else if (prompt.reason === "spendBuff") {
      requireLegal(state.resolution, "No effect is resolving");
      spendBuffs(state, player, action.cards);
      const times = prompt.perBuff ? action.cards.length : Number(action.cards.length > 0);
      state.resolution.remaining.unshift(
        ...Array.from({ length: times }, () => prompt.afterSpend ?? []).flat(),
      );
    } else if (prompt.reason === "readyBySpendingBuff") {
      requireLegal(action.order === undefined, "List the units in payment order using cards");
      requireLegal(state.resolution, "No effect is resolving");
      requireLegal(canSpendBuffs(state, player, action.cards), "Each unit must spend its own buff");
      // Perform each unit's payment and ready instruction before proceeding to the next.
      for (const id of action.cards) {
        spendBuffs(state, player, [id]);
        ready(state, player, [state.cards[id]]);
      }
    } else if (prompt.reason === "recycle" || prompt.reason === "predict") {
      recycle(
        state,
        player,
        action.cards.map((id) => state.cards[id]),
      );
    }
    state.prompt = undefined;
    return;
  }
  requireLegal(state.priority === player, "You do not have priority");
  switch (action.type) {
    case "rune":
      useRune(state, player, action);
      break;
    case "hide": {
      const card = owned(state, player, action.card);
      requireLegal(
        state.phase === "main" && state.turnPlayer === player && !state.chain.length,
        "Hide requires an open state on your turn",
      );
      requireLegal(
        (card.zone === "hand" || card.zone === "champion") && keyword(state, card, "hidden") > 0,
        "Card cannot be hidden",
      );
      requireLegal(
        state.battlefields.some(
          (field) => field.id === action.location && field.controller === player,
        ),
        "You must control the battlefield",
      );
      const capacity = hiddenCapacity(state, player, action.location);
      requireLegal(
        Object.values(state.cards).filter(
          (card) => card.zone === "hidden" && card.location === action.location,
        ).length < capacity,
        "Battlefield has no free hidden slot",
      );
      const energyPayment = action.payment === "energy";
      requireLegal(
        !energyPayment ||
          board(state, player).some((card) => definition(card).behavior?.passive === "energyHide"),
        "No ability permits paying Energy to hide",
      );
      const free = state.players[player].freeHide;
      pay(
        state,
        player,
        {
          energy: !free && energyPayment ? 1 : 0,
          power: !free && !energyPayment ? 1 : 0,
          domains: [],
        },
        undefined,
        0,
        action.power,
        [],
        action.energyPayment,
      );
      relocate(state, card, "hidden", action.location);
      card.hiddenTurn = state.turn;
      event(state, { type: "hidden", player, location: action.location });
      emit(state, "hide", player, undefined, action.location);
      break;
    }
    case "play":
      playCard(state, player, action, undefined, quote);
      break;
    case "activate":
      activateAbility(state, player, action);
      break;
    case "move": {
      assertTiming(state, player);
      requireLegal(
        !state.chain.length && !state.showdown,
        "Standard movement requires a neutral open state",
      );
      requireLegal(
        action.cards.length > 0 && new Set(action.cards).size === action.cards.length,
        "Choose distinct units to move",
      );
      const moving = action.cards.map((id) => owned(state, player, id));
      const field = state.battlefields.find((field) => field.id === action.destination);
      requireLegal(action.destination === base(player) || field, "Invalid destination");
      for (const card of moving) {
        requireLegal(
          card.zone === "board" && definition(card).kind === "unit" && card.ready,
          "Only ready units can move",
        );
        requireLegal(card.location !== action.destination, "Unit is already at destination");
        requireLegal(
          standardMoveConnected(state, card, action.destination),
          "Battlefield-to-battlefield movement requires Ganking",
        );
        requireLegal(
          moveDestinations(state, card).includes(action.destination),
          "Units cannot move to this destination",
        );
      }
      const tax = movementCost(
        state,
        player,
        moving
          .filter((card) => !card.skipMoves?.length)
          .map((card) => ({ card, destination: action.destination })),
      );
      pay(state, player, tax, undefined, 0, action.power, [], action.energyPayment);
      if (tax.energy || tax.power)
        event(state, { type: "movementCostPaid", player, cost: tax, location: action.destination });
      exhaust(state, player, moving);
      moveUnits(state, moving, action.destination, player, undefined, undefined, true);
      cleanup(state);
      break;
    }
    case "pass":
      pass(state);
      break;
    case "endTurn":
      assertTiming(state, player);
      requireLegal(
        !state.chain.length && !state.showdown,
        "Finish chains and showdowns before ending the turn",
      );
      beginEndingPhase(state);
      break;
    default:
      throw new IllegalAction("This action is not available now");
  }
}
/** Resolve a player's description to the same legal choice used by the numbered card picker. */
export function applyCardIdentification(
  state: GameState,
  player: PlayerId,
  traits: CardIdentification,
): ActionResult {
  const prompt = state.prompt;
  if (prompt?.type !== "choice" || prompt.player !== player)
    return { ok: false, state, error: "No card naming choice for this player" };
  const name = identifyCardName(traits);
  const option = prompt.options.findIndex((o) =>
    o.effects.some((e) => e.type === "rememberSpellName" && e.name === name),
  );
  if (option < 0) return { ok: false, state, error: "Identify one legal card for this choice" };
  return applyAction(state, player, { type: "chooseOption", option });
}

/** A rejected command leaves the original state untouched, including PRNG and event history. */
export function applyAction(state: GameState, player: PlayerId, action: Action): ActionResult {
  return applyPlayerAction(state, player, action);
}

/** Reproduce the event and move log format used by pre-ban hosted checksums. */
export function applyLegacyHistoryAction(
  state: GameState,
  player: PlayerId,
  action: Action,
): ActionResult {
  return applyPlayerAction(state, player, action, true);
}

function applyPlayerAction(
  state: GameState,
  player: PlayerId,
  action: Action,
  legacy = false,
): ActionResult {
  if (action.type === "manualCorrection")
    return applyRiftboundCorrection(state, player, action.command);
  if (action.type === "setPriority") {
    if (!state.players[player] || state.winner)
      return {
        ok: false,
        state,
        error: "Only a seated player in an active game can change priority controls",
      };
    if (
      (action.mode !== undefined && action.mode !== "auto" && action.mode !== "full-control") ||
      (action.holdNext !== undefined && typeof action.holdNext !== "boolean") ||
      (action.skipResourceOnly !== undefined && typeof action.skipResourceOnly !== "boolean") ||
      (action.mode === undefined &&
        action.holdNext === undefined &&
        action.skipResourceOnly === undefined)
    )
      return { ok: false, state, error: "Invalid priority preference" };
    const next = structuredClone(state);
    const current = next.priorityPreferences?.[player] ?? {
      mode: "auto",
      holdNext: false,
      skipResourceOnly: true,
    };
    next.priorityPreferences = {
      ...next.priorityPreferences,
      [player]: {
        ...current,
        ...(action.mode === undefined ? {} : { mode: action.mode }),
        ...(action.holdNext === undefined ? {} : { holdNext: action.holdNext }),
        ...(action.skipResourceOnly === undefined
          ? {}
          : { skipResourceOnly: action.skipResourceOnly }),
      },
    };
    return { ok: true, state: next };
  }
  const result = reduceAction(state, player, action);
  if (result.ok) {
    if (legacy)
      projectLegacyEvents(result.state, (state.suspendedAction?.checkpoint ?? state).events.length);
    recordAcceptedAction(state, player, action, result.state, legacy);
  }
  return result;
}

function projectLegacyEvents(state: GameState, firstChangedEvent: number): void {
  const sequences: number[] = [];
  for (const event of state.events.splice(firstChangedEvent)) {
    const sequence = state.events.length + 1;
    sequences[event.sequence] = sequence;
    if (event.type === "resourcesSpent" || event.type === "inspectionRecycle") continue;
    if (event.type === "draw") {
      delete event.card;
      delete event.cardId;
    }
    if (event.type === "disempowered") delete event.source;
    if (event.damageBatch !== undefined)
      event.damageBatch = sequences[event.damageBatch] ?? event.damageBatch;
    event.sequence = sequence;
    state.events.push(event);
  }
}

function recordAcceptedAction(
  state: GameState,
  player: PlayerId,
  action: Action,
  next: GameState,
  legacy = false,
) {
  recordMoveLog(next, state, player, action, legacy);
  // Suspended effects replay an older checkpoint; preference changes while waiting survive it.
  if (state.priorityPreferences)
    next.priorityPreferences = structuredClone(state.priorityPreferences);
  const hold = (action.type === "play" || action.type === "activate") && action.holdPriority;
  if (hold || (action.type === "pass" && next.priorityPreferences?.[player]?.holdNext)) {
    const current = next.priorityPreferences?.[player] ?? {
      mode: "auto",
      holdNext: false,
      skipResourceOnly: true,
    };
    next.priorityPreferences = {
      ...next.priorityPreferences,
      [player]: { ...current, holdNext: !!hold },
    };
  }
}

/** Read the native payment failure without changing public action-result serialization. */
export function inspectActionPayment(
  state: GameState,
  player: PlayerId,
  action: Action,
  options: { includeActionMetadata?: boolean } = {},
) {
  let diagnostic: ResourceShortfall | undefined;
  const result = reduceAction(state, player, action, (error) => {
    diagnostic = error;
  });
  if (result.ok && options.includeActionMetadata)
    recordAcceptedAction(state, player, action, result.state);
  return {
    result,
    shortfall: diagnostic?.resource,
    preferredPowerDomains: diagnostic?.preferredPowerDomains,
  };
}

/** A trusted clock announcement releases turn one after both seats finish setup. */
export function startPreparedRoundClock(state: GameState): ActionResult {
  if (!state.awaitingRoundStart || state.phase !== "mulligan" || state.winner)
    return { ok: false, state, error: "No pending opening round clock" };
  if (state.mulligans.length === 2)
    return applyTournamentRemedy(state, state.turnPlayer, { type: "beginPreparedGame" });
  const next = structuredClone(state);
  delete next.awaitingRoundStart;
  return { ok: true, state: next };
}

/** Trusted tournament remedy. Reuse the duel journal if the resulting triggers need a choice. */
export function applyTournamentRemedy(
  state: GameState,
  player: PlayerId,
  remedy: TournamentRemedy,
): ActionResult {
  return reduceAction(state, player, remedy, undefined, undefined, true);
}

function isTournamentRemedy(action: Action | TournamentRemedy): action is TournamentRemedy {
  return (
    action.type === "beginPreparedGame" ||
    action.type === "restoreMissedDraws" ||
    action.type === "restoreMissedRunes"
  );
}

function reduceAction(
  state: GameState,
  player: PlayerId,
  action: Action | TournamentRemedy,
  onShortfall?: (error: ResourceShortfall) => void,
  quote?: QuotePlay,
  trustedRemedy = false,
): ActionResult {
  const suspended = action.type === "concede" ? undefined : state.suspendedAction;
  const checkpoint = suspended?.checkpoint ?? state;
  const rootPlayer = suspended?.player ?? player,
    rootAction = suspended?.action ?? action;
  if (isTournamentRemedy(action) && !trustedRemedy)
    return { ok: false, state, error: "Only a judge can apply this remedy" };
  const decisions =
    suspended && !isTournamentRemedy(action) ? [...suspended.decisions, { player, action }] : [];
  const next = structuredClone(checkpoint);
  delete next.suspendedAction;
  beginExecution(next, decisions, perform);
  try {
    refreshBoard(next);
    if (rootAction.type === "beginPreparedGame") {
      requireLegal(
        next.awaitingRoundStart && next.phase === "mulligan" && next.mulligans.length === 2,
        "Opening setup must be complete",
      );
      delete next.awaitingRoundStart;
      startTurn(next);
    } else if (rootAction.type === "restoreMissedDraws") {
      draw(next, rootPlayer, rootAction.count);
      checkVictory(next);
    } else if (rootAction.type === "restoreMissedRunes") {
      channelRunes(next, rootPlayer, rootAction.ready, rootAction.exhausted);
    } else perform(next, rootPlayer, rootAction, quote);
    advance(next);
    finishExecution(next);
    if (next.winner && !state.winner)
      for (const card of Object.values(next.cards).filter((card) => card.zone === "hidden"))
        reveal(next, card);
    return { ok: true, state: next };
  } catch (error) {
    if (error instanceof ExecutionPaused) {
      next.suspendedAction = {
        checkpoint: structuredClone(checkpoint),
        player: rootPlayer,
        action: structuredClone(rootAction),
        decisions: structuredClone(decisions),
      };
      return { ok: true, state: next };
    }
    if (error instanceof ResourceShortfall) onShortfall?.(error);
    if (error instanceof IllegalAction) return { ok: false, state, error: error.message };
    throw error;
  } finally {
    endExecution(next);
  }
}
