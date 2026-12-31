import { matchesAffiliation } from "@tcg/alpha-clash-types";
import {
  applyDamage,
  damageAmountBeforePrevention,
  executeEffects,
  checkStateBasedActions,
  defeatIfLethal,
  fireTriggers,
  gainContenderHealth,
  resolveEffectTargets,
  paidPreventionAmount,
  offerPaidDamagePrevention,
  sharedBarrierApplies,
} from "./effects.ts";
import { activeStaticAbilities, specificResourceCost } from "./state.ts";
import { canPayCost, payCost } from "./resources.ts";
import {
  effectiveAttack,
  isDamagePrevented,
  effectiveDefense,
  effectiveKeywords,
  getDefinition,
  isAttachedEmpowerment,
  isInPlayZone,
  isAttackProhibitedByEffect,
  keywordValue,
  logMove,
  moveCardToZone,
  matchesSubtypes,
  initialAttack,
} from "./state.ts";
import {
  opponentOf,
  type ClashState,
  type EffectContext,
  type MatchState,
  type PlayerId,
} from "./types.ts";

function isCombatantInPlay(state: MatchState, cardId: string): boolean {
  if (state.pendingDefeats.some((defeat) => defeat.cardId === cardId)) return false;
  const card = state.cards[cardId];
  if (!card || !isInPlayZone(card)) return false;
  const definition = getDefinition(state, cardId);
  return definition.cardType === "clash" || definition.cardType === "contender";
}

/**
 * C1 Attack Step (504.2a): engage the attacker, declare a target, resolve
 * Trigger-Attack and Barrage, then open the Counter Step.
 */
export function initiateClash(
  state: MatchState,
  playerId: PlayerId,
  attackerId: string,
  targetId: string,
  validateOnly = false,
): string | null {
  if (state.phase.name !== "primary")
    return "Clashes can only be initiated during your Primary Phase.";
  if (playerId !== state.activePlayer)
    return "Only the active player may initiate a Clash (503.1d).";
  if (state.turnNumber === 1) {
    // Rule 103.8a - the first player may not clash on their first turn.
    return "The first player may not initiate a Clash on their first turn.";
  }
  const attackLimit = state.attackDeclarationLimitByPlayer[playerId];
  if (attackLimit !== undefined && (state.attacksDeclaredByPlayer[playerId] ?? 0) >= attackLimit) {
    return "A card effect prevents further attacks this turn.";
  }
  const attacker = state.cards[attackerId];
  if (!attacker) return `Unknown attacker: ${attackerId}`;
  if (attacker.controller !== playerId) return "You can only attack with cards you control.";
  if (!isCombatantInPlay(state, attackerId)) return "Attacker is not in play.";
  if (!attacker.ready) return "Attacker is already engaged.";
  // Rule 101.2: an attack prohibition also overrides a forced attack.
  if (
    attacker.temporaryMods.some(
      (mod) =>
        mod.preventAttacking &&
        (!mod.againstContendersOnly || state.cards[targetId]?.zone === "contender") &&
        (mod.attackProhibitedAgainst === undefined ||
          (state.cards[targetId] &&
            mod.attackProhibitedAgainst.includes(state.cards[targetId].controller))),
    )
  ) {
    return "A card effect prevents this card from attacking.";
  }
  // Rule 611: a forced card must attack its victim before other attacks.
  // The effect is negated when the victim leaves play (611.2f).
  const forcedMod = attacker.temporaryMods.find((mod) => mod.forcedAttack);
  if (forcedMod?.forcedAttack) {
    const victimId = forcedMod.forcedAttack.victimId;
    if (!isCombatantInPlay(state, victimId)) {
      if (!validateOnly)
        attacker.temporaryMods = attacker.temporaryMods.filter((mod) => mod !== forcedMod);
    } else if (targetId !== victimId) {
      return `${getDefinition(state, attackerId).name} must attack ${getDefinition(state, victimId).name} (rule 611).`;
    }
  }
  if (!validateOnly) {
    const required = mandatoryAttackIds(state);
    const forced =
      (forcedMod?.forcedAttack && isCombatantInPlay(state, forcedMod.forcedAttack.victimId)) ||
      required.has(attackerId)
        ? undefined
        : (ableForcedAttackCard(state, playerId) ??
          ableMandatoryAttackCard(state, playerId, required));
    if (forced) {
      return `${getDefinition(state, forced).name} must declare its forced attack first (rule 611.2a).`;
    }
  }
  if (
    effectiveKeywords(state, attackerId).includes("observant") &&
    attacker.enteredPlayOnTurn === state.turnNumber
  ) {
    // Rule 704.12b - Observant cards can't attack the turn they enter play.
    return "Attacker is Observant and can't attack the turn it enters play.";
  }

  const target = state.cards[targetId];
  if (!target) return `Unknown attack target: ${targetId}`;
  if (
    getDefinition(state, attackerId).cardType === "contender" &&
    activeStaticAbilities(state).some(
      (view) => view.ability.kind === "static" && view.ability.contenderLockout !== undefined,
    )
  ) {
    return "Contenders can't attack while the Garrison static is active.";
  }
  if (target.controller === playerId) {
    // Rule 303.7a - you can't attack your own Contender or Clash cards.
    return "You can't attack your own cards.";
  }
  // Rule 704.24c (v8.0) - if an opposing card with Daunting exists, it must
  // be the target; with several, the attacker chooses among them (704.24d).
  // The presence of Daunting never forces an attack (704.24e).
  const dauntingCandidates = Object.values(state.cards).filter(
    (card) =>
      card.controller === opponentOf(playerId) &&
      card.zone === "clash" &&
      effectiveKeywords(state, card.instanceId).includes("daunting"),
  );
  if (
    dauntingCandidates.length > 0 &&
    !dauntingCandidates.some((card) => card.instanceId === targetId)
  ) {
    return "An opposing card with Daunting must be the target of the attack (rule 704.24c).";
  }
  const targetDefinition = getDefinition(state, targetId);
  const attackerDefinition = getDefinition(state, attackerId);
  if (isAttackProhibitedByEffect(state, attackerId, targetId)) {
    if (
      targetDefinition.cardType === "contender" &&
      target.temporaryMods.some((mod) => mod.preventBeingAttacked)
    ) {
      return "Contenders cannot be attacked until end of turn.";
    }
    return "That card can't be attacked by this Clash card.";
  }
  const hasCloseCombat = effectiveKeywords(state, attackerId).includes("close-combat");
  if (targetDefinition.cardType === "contender") {
    if (
      activeStaticAbilities(state).some((view) => view.ability.protectContendersWithClash) &&
      Object.values(state.cards).some(
        (card) =>
          card.zone === "clash" &&
          card.controller === target.controller &&
          !card.faceDown &&
          !card.tokenLeftPlay &&
          getDefinition(state, card.instanceId).cardType === "clash",
      )
    )
      return "A Contender protected by a Clash card cannot be attacked.";
    // Contenders are always legal attack targets for the opponent (504.1) —
    // unless an effect locks them ("Contenders cannot be attacked until end
    // of turn", e.g. Arghor).
    if (target.temporaryMods.some((mod) => mod.preventBeingAttacked)) {
      return "Contenders cannot be attacked until end of turn.";
    }
  } else if (targetDefinition.cardType === "clash") {
    if (target.zone !== "clash") return "Attack target is not in the Clash Zone.";
    // Rule 704.24b (v8.0) - a Daunting card may be attacked as though it
    // were engaged, so the Close Combat gate does not apply to it.
    const targetDaunting = effectiveKeywords(state, targetId).includes("daunting");
    const readyPermission =
      target.ready &&
      !hasCloseCombat &&
      !targetDaunting &&
      activeStaticAbilities(state).some((view) => {
        const permission = view.ability.canAttackReady;
        if (!permission) return false;
        const ctx = { state, playerId: view.source.controller, sourceId: view.source.instanceId };
        return (
          resolveEffectTargets(state, permission.attacker, ctx).includes(attackerId) &&
          resolveEffectTargets(state, permission.target, ctx).includes(targetId)
        );
      });
    if (target.ready && !hasCloseCombat && !targetDaunting && !readyPermission) {
      // Rule 303.8 - ready Clash cards can only be attacked by Close Combat.
      return "Ready Clash cards can only be attacked by Close Combat.";
    }
  } else {
    return "You can only attack an opponent's Contender or Clash card.";
  }
  // "This card can only attack Clash cards": an active restriction on the
  // attacker narrows its legal targets.
  for (const view of activeStaticAbilities(state)) {
    const restriction = view.ability.kind === "static" ? view.ability.attackRestriction : undefined;
    if (!restriction) continue;
    const restrictedIds = resolveEffectTargets(state, restriction.target, {
      state,
      playerId: view.source.controller,
      sourceId: view.source.instanceId,
    });
    if (restrictedIds.includes(attackerId)) {
      if (!restriction.onlyCardTypes.includes(targetDefinition.cardType)) {
        return restriction.onlyCardTypes.length
          ? "This card can only attack Clash cards."
          : "This card cannot attack.";
      }
      if (
        restriction.requiresAttachedWeapon &&
        !state.cards[attackerId]!.attachedTo &&
        !Object.values(state.cards).some((card) => {
          if (card.attachedTo !== attackerId) return false;
          const attached = getDefinition(state, card.instanceId);
          return matchesSubtypes(attached, ["weapon"]);
        })
      ) {
        return "This card can't attack without an attached Weapon.";
      }
    }
  }

  const targetCost = activeStaticAbilities(state).reduce((amount, view) => {
    const cost = view.ability.attackTargetCost;
    if (!cost) return amount;
    const targets = resolveEffectTargets(state, cost.target, {
      state,
      playerId: view.source.controller,
      sourceId: view.source.instanceId,
    });
    return amount + (targets.includes(targetId) ? cost.amount : 0);
  }, 0);
  if (targetCost > 0 && !canPayCost(state, playerId, { total: targetCost })) {
    return "The attacking player cannot pay the additional attack target cost.";
  }
  if (validateOnly) return null;
  if (targetCost > 0) {
    const error = payCost(state, playerId, { total: targetCost });
    if (error) return error;
    logMove(state, {
      type: "clash.cost",
      playerId,
      public: true,
      message: `The attacking player pays ${targetCost} additional resources to attack ${targetDefinition.name}.`,
    });
  }
  attacker.ready = false;
  // The target had to be legal under Daunting. Validation alone never consumes it.
  const defendingCard = state.cards[targetId];
  if (defendingCard.temporaryMods.some((m) => m.untilAttacked))
    defendingCard.temporaryMods = defendingCard.temporaryMods.filter((m) => !m.untilAttacked);
  state.attackedCardIdsThisTurn.push(attackerId);
  // Rule 504.1 - the attack is declared: count it before Trigger-Attack
  // resolves so "the second attack you have declared this turn" conditions
  // read the declaring attack's number. The attacker's card type is recorded
  // for filtered conditions ("declared with a Clash card").
  state.attacksDeclaredByPlayer[playerId] = (state.attacksDeclaredByPlayer[playerId] ?? 0) + 1;
  state.attackAttackerTypesByPlayer[playerId] = [
    ...(state.attackAttackerTypesByPlayer[playerId] ?? []),
    attackerDefinition.cardType,
  ];
  if (targetDefinition.cardType === "contender") {
    state.attackedContenderThisTurn[playerId] = true;
  }
  fireTriggers(
    state,
    { event: "becomesEngaged", sourceId: attackerId, eventCardId: attackerId },
    { state, playerId, sourceId: attackerId },
  );
  const clash: ClashState = {
    attackerId,
    targetId,
    step: "attack",
    obstructors: [],
    attackerBuffPlayed: false,
    defenderBuffPlayed: false,
    attackNegated: false,
    requiredObstructorIds: [],
  };
  state.clash = clash;
  state.phase = { name: "clash" };
  // Rule 117.2a - non-clash damage expires with the phase: the Primary
  // Phase's non-clash damage is cleared before the Clash begins.
  for (const card of Object.values(state.cards)) {
    // ST4-008. The demand belongs to the next attack even if the card
    // will fail an obstruction check. Never carry it to a third attack.
    if (card.temporaryMods.some((m) => m.mustObstructNextAttackBy === playerId)) {
      clash.requiredObstructorIds.push(card.instanceId);
      card.temporaryMods = card.temporaryMods.filter(
        (m) => m.mustObstructNextAttackBy !== playerId,
      );
    }
    // A hit extended to both the next clash and the end of the turn counts once.
    card.phaseDamage =
      (card.retainedPhaseDamage ?? 0) +
      (card.turnPhaseDamage ?? 0) -
      (card.phaseDamageWithBothDurations ?? 0);
    delete card.phaseDamageWithBothDurations;
    delete card.retainedPhaseDamage;
  }
  logMove(state, {
    playerId,
    type: "clash.declare",
    message: `${getDefinition(state, attackerId).name} attacks ${getDefinition(state, targetId).name}.`,
    public: true,
  });

  const ctx: EffectContext = { state, playerId, sourceId: attackerId };
  fireTriggers(state, { event: "attackDeclared", sourceId: attackerId }, ctx);

  const barrage = keywordValue(state, attackerId, "barrage");
  if (barrage > 0) {
    // Rule 704.3c - optional Barrage: divide initial attack power among up to
    // X target Clash cards; official rulings allow own-side Clash cards too.
    const candidates = Object.values(state.cards)
      .filter(
        (card) =>
          card.zone === "clash" &&
          !card.faceDown &&
          getDefinition(state, card.instanceId).cardType === "clash" &&
          // Rule 704.16 - opponent's Safeguarded cards can't be targeted.
          !(
            card.controller !== playerId &&
            effectiveKeywords(state, card.instanceId).includes("safeguard")
          ),
      )
      .map((card) => card.instanceId);
    const barrageDamage = initialAttack(state, attackerId);
    if (barrageDamage > 0 && candidates.length > 0) {
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "division",
        playerId,
        sourceId: attackerId,
        prompt: `Barrage ${barrage}: divide ${barrageDamage} damage among up to ${barrage} Clash cards (empty to decline).`,
        total: barrageDamage,
        candidates,
        maxTargets: barrage,
      });
    }
  }

  clash.step = "counter";
  state.responseWindow = { openFor: opponentOf(playerId), kind: "counter-attack" };
  return null;
}

function obstructionGuardBlocks(
  state: MatchState,
  attackerId: string,
  candidateId: string,
): boolean {
  if (
    state.cards[attackerId].temporaryMods.some(
      (m) =>
        m.prohibitObstruction &&
        (m.clashDefenseAtLeast === undefined ||
          (getDefinition(state, candidateId).cardType === "clash" &&
            effectiveDefense(state, candidateId) >= m.clashDefenseAtLeast)),
    )
  )
    return true;
  if (
    state.cards[attackerId].temporaryMods.some((m) => m.requireEqualKeywordsToObstruct) &&
    effectiveKeywords(state, candidateId).length < effectiveKeywords(state, attackerId).length
  )
    return true;
  for (const view of activeStaticAbilities(state)) {
    const guard = view.ability.kind === "static" ? view.ability.obstructionGuard : undefined;
    if (!guard) continue;
    const guardedIds = resolveEffectTargets(state, guard.target, {
      state,
      playerId: view.source.controller,
      sourceId: view.source.instanceId,
    });
    // "This card can't be obstructed" guards the ATTACKER being obstructed.
    if (!guardedIds.includes(attackerId)) continue;
    const obstructorDefinition = getDefinition(state, candidateId);
    const affiliations = guard.restrictAffiliations;
    const affiliationBlocked =
      affiliations !== undefined &&
      (affiliations.length === 0 || matchesAffiliation(obstructorDefinition, affiliations));
    // "can't be obstructed by cards with an initial attack of N or less":
    // the obstructor's initial attack decides (rule 211), before normal mods.
    const attackBlocked =
      guard.attackerAttackAtMost !== undefined &&
      initialAttack(state, candidateId) <= guard.attackerAttackAtMost;
    if (
      (affiliations === undefined &&
        guard.attackerAttackAtMost === undefined &&
        !guard.obstructorAttackBelowInitialAttack) ||
      affiliationBlocked ||
      attackBlocked ||
      (guard.obstructorAttackBelowInitialAttack &&
        effectiveAttack(state, candidateId) < initialAttack(state, attackerId))
    ) {
      return true;
    }
  }
  return false;
}

/** C3 Obstruct Step (504.2c): the defender declares ready Clash cards to obstruct. */
export function declareObstructors(
  state: MatchState,
  playerId: PlayerId,
  obstructorIds: readonly string[],
): string | null {
  const clash = state.clash;
  if (!clash || state.phase.name !== "clash") return "No clash is in progress.";
  if (clash.step !== "obstruct") return "It is not the Obstruct Step.";
  if (clash.attackNegated || clash.attackerRemoved) {
    endClash(state);
    return "The attack was negated.";
  }
  const defender = opponentOf(state.activePlayer);
  if (playerId !== defender) return "Only the defending player may obstruct.";

  const explicitCount = obstructorIds.length;
  const declared = new Set<string>();
  // "Target Clash card ... must obstruct this card if able": auto-declare
  // the demanded cards that pass the same legality checks (ready, in the
  // Clash Zone, Flight/Interception rules, guard statics).
  for (const requiredId of clash.requiredObstructorIds) {
    if (declared.has(requiredId) || obstructorIds.includes(requiredId)) continue;
    const required = state.cards[requiredId];
    if (!required || required.controller !== defender) continue;
    if (required.zone !== "clash" || !required.ready || required.distracted) continue;
    if (required.temporaryMods.some((mod) => mod.preventObstructing)) continue;
    if (getDefinition(state, requiredId).cardType !== "clash") continue;
    if (requiredId === clash.targetId) continue;
    if (
      effectiveKeywords(state, clash.attackerId).includes("flight") &&
      !effectiveKeywords(state, requiredId).some(
        (keyword) => keyword === "flight" || keyword === "interception",
      )
    ) {
      continue;
    }
    // "This card can't obstruct": the ban rejects the auto-declaration.
    let banned = false;
    for (const view of activeStaticAbilities(state)) {
      const ban = view.ability.kind === "static" ? view.ability.obstructBan : undefined;
      if (!ban) continue;
      const bannedIds = resolveEffectTargets(state, ban.target, {
        state,
        playerId: view.source.controller,
        sourceId: view.source.instanceId,
      });
      if (bannedIds.includes(requiredId)) {
        banned = true;
        break;
      }
    }
    if (banned || obstructionGuardBlocks(state, clash.attackerId, requiredId)) continue;
    obstructorIds = [...obstructorIds, requiredId];
  }

  // A lone demanded card cannot obstruct Torment without a second card.
  if (
    explicitCount === 0 &&
    obstructorIds.length < 2 &&
    effectiveKeywords(state, clash.attackerId).includes("torment")
  )
    obstructorIds = [];
  if (obstructorIds.length === 0) {
    clash.step = "attackerBuff";
    return null;
  }
  for (const obstructorId of obstructorIds) {
    if (declared.has(obstructorId)) {
      return "That Clash card is already obstructing this attack.";
    }
    declared.add(obstructorId);
    const obstructor = state.cards[obstructorId];
    if (!obstructor) return `Unknown obstructor: ${obstructorId}`;
    if (obstructor.controller !== defender) return "Obstructors must be cards you control.";
    // AC5-119 FAC. This permission does not override Flight, Torment, or any other restriction.
    const contender =
      obstructor.zone === "contender" &&
      activeStaticAbilities(state).some(
        (view) => view.source.instanceId === obstructorId && view.ability.canObstructAsContender,
      );
    if ((!contender && obstructor.zone !== "clash") || !obstructor.ready) {
      return "Obstructors must be ready Clash cards in your Clash Zone.";
    }
    if (obstructor.distracted) return "Distracted Clash cards cannot obstruct this step (703.20).";
    if (obstructor.temporaryMods.some((mod) => mod.preventObstructing))
      return "That Clash card cannot obstruct.";
    if (!contender && getDefinition(state, obstructorId).cardType !== "clash") {
      // Attached Weapons sit in the Clash Zone but aren't Clash cards.
      return "Only Clash cards can obstruct.";
    }
    if (obstructorId === clash.targetId) {
      // Rule 303.10 - a Clash card can't obstruct an attack targeting itself.
      return "The attack target can't obstruct for itself.";
    }
    // "This card can't obstruct": an active ban on the obstructor rejects it.
    for (const view of activeStaticAbilities(state)) {
      const ban = view.ability.kind === "static" ? view.ability.obstructBan : undefined;
      if (!ban) continue;
      const bannedIds = resolveEffectTargets(state, ban.target, {
        state,
        playerId: view.source.controller,
        sourceId: view.source.instanceId,
      });
      if (bannedIds.includes(obstructorId)) {
        return "That Clash card can't obstruct.";
      }
    }
    if (
      effectiveKeywords(state, clash.attackerId).includes("flight") &&
      !effectiveKeywords(state, obstructorId).some(
        (keyword) => keyword === "flight" || keyword === "interception",
      )
    ) {
      // Rule 704.8b - Flight attackers can only be obstructed by Flight/Interception.
      return "Only Clash cards with Flight or Interception can obstruct this attacker.";
    }
    // Rule 704 - "can't be obstructed by (Alpha symbol) Clash cards": an
    // active obstruction guard on the attack target rejects matching
    // obstructors.
    if (obstructionGuardBlocks(state, clash.attackerId, obstructorId))
      return "That Clash card can't obstruct this attack target.";
  }
  if (effectiveKeywords(state, clash.attackerId).includes("torment") && declared.size < 2) {
    // Rule 704.18b - Torment attackers can only be obstructed by two or more.
    return "This attacker with Torment can only be obstructed by two or more Clash cards.";
  }

  for (const obstructorId of obstructorIds) {
    state.cards[obstructorId].ready = false;
    clash.obstructors.push(obstructorId);
  }
  logMove(state, {
    playerId,
    type: "clash.obstruct",
    message: obstructorIds.some((id) => state.cards[id].zone === "contender")
      ? `${declared.size} card(s) obstruct the attack.`
      : `${declared.size} Clash card(s) obstruct the attack.`,
    public: true,
  });
  fireTriggers(
    state,
    // The attacking Clash card rides along as the event card so obstruct
    // triggers can inspect it ("If the attacking Clash card has a counter").
    { event: "obstructDeclared", eventCardId: clash.attackerId },
    { state, playerId, sourceId: clash.obstructors[0] ?? clash.attackerId },
  );
  clash.step = "attackerBuff";
  return null;
}

/** Advance the clash after a response window closes (e.g. Counter Step passed). */
export function advanceClashAfterWindow(state: MatchState): void {
  const clash = state.clash;
  if (!clash || state.phase.name !== "clash") return;
  if (clash.attackNegated) {
    // Rule 703.4b - a negated attack ends the clash after Standby resolves.
    endClash(state);
    return;
  }
  if (clash.step === "counter") {
    clash.step = "obstruct";
  }
}

/**
 * C6 Damage Step (504.2f): Superspeed cards deal damage first, then the
 * remaining assignments resolve simultaneously; Breakthrough excess hits the
 * defending Contender; Necrotic marks survivors; Recover heals dealers;
 * Trigger-Victory resolves for dealers that defeated opposing Clash cards.
 *
 * Note: the rulebook's second Superspeed example (504.2f) is internally
 * contradictory ("causing the attacker to not deal damage because it was
 * defeated" vs. the same attacker assigning damage two sentences later).
 * This engine implements the primary rule from 704.13b/c: within the
 * Superspeed tier a card defeated by earlier damage deals nothing (704.13c),
 * and when every participant has Superspeed the damage is simultaneous
 * instead (704.13e).
 */
export function resolveClashDamage(state: MatchState): void {
  const clash = state.clash;
  if (!clash) return;
  clash.step = "damage";
  const attackerId = clash.attackerId;
  const attacker = state.cards[attackerId];
  const defender = opponentOf(state.activePlayer);

  if (!attacker || !isCombatantInPlay(state, attackerId)) {
    // Rule 504.3 - if the attacker leaves play, the clash ends with no damage.
    endClash(state);
    return;
  }

  // Rule 303.9/504.2c.3 - once obstructors are declared, the attacker is
  // attacking the obstructors even if every obstructor later leaves the
  // clash; it never reverts to the original target.
  const wasObstructed = clash.obstructors.length > 0;
  const aliveObstructors = clash.obstructors.filter((id) => isCombatantInPlay(state, id));
  const attackerContext: EffectContext = {
    state,
    playerId: state.activePlayer,
    sourceId: attackerId,
  };
  const targetInPlay = isCombatantInPlay(state, clash.targetId);

  interface Dealer {
    readonly id: string;
    readonly controller: PlayerId;
    readonly superspeed: boolean;
  }
  // Rule 504.2f - all cards involved deal clash damage: the attacker strikes
  // each obstructor (or the unobstructed target), while obstructors and an
  // unobstructed Contender/Clash-card target strike back at the attacker.
  const counterparties = wasObstructed ? aliveObstructors : targetInPlay ? [clash.targetId] : [];
  const dealers: Dealer[] = [
    {
      id: attackerId,
      controller: state.activePlayer,
      superspeed: effectiveKeywords(state, attackerId).includes("superspeed"),
    },
    ...counterparties.map((id) => ({
      id,
      controller: state.cards[id].controller,
      superspeed: effectiveKeywords(state, id).includes("superspeed"),
    })),
  ];
  const ssDealers = dealers.filter((dealer) =>
    clash.damageResolution
      ? clash.damageResolution.superspeedDealerIds.includes(dealer.id)
      : dealer.superspeed,
  );
  const nonSsDealers = dealers.filter((dealer) => !dealer.superspeed);
  // Rule 704.13e - when every participant has Superspeed it doesn't apply:
  // the damage resolves as a single simultaneous tier.
  const superspeedApplies = clash.damageResolution?.superspeedApplies ?? nonSsDealers.length > 0;
  const simultaneousDealers = clash.damageResolution
    ? dealers.filter((dealer) => clash.damageResolution?.simultaneousDealerIds.includes(dealer.id))
    : superspeedApplies
      ? nonSsDealers
      : dealers;

  const attackerAttack = Math.max(0, effectiveAttack(state, attackerId));
  // Rule 704.4c - Breakthrough excess is measured against the obstructors'
  // defense before any damage is assigned.
  const obstructorTotalDefense = aliveObstructors.reduce(
    (total, id) => total + Math.max(0, effectiveDefense(state, id)),
    0,
  );

  const resolution = (clash.damageResolution ??= {
    superspeedResolved: false,
    superspeedApplies,
    superspeedDealerIds: ssDealers.map((dealer) => dealer.id),
    simultaneousDealerIds: simultaneousDealers.map((dealer) => dealer.id),
    completed: false,
    attackerAttack,
    obstructorTotalDefense,
    hadObstructors: aliveObstructors.length > 0,
    damageLog: [],
    barrierAllocations: {},
    barrierOrder: {},
    sharedBarrierFirst: {},
    mixedBarrierOrder: {},
    sharedBarrierTargets: {},
    sharedBarrierAllocations: {},
  });
  if (resolution.completed) return;
  const damageLog = resolution.damageLog;

  // AC8-147 replaces the amount assigned, not the printed attack. Preview and
  // application must use the same live value across damage-prevention choices.
  const dealerAmount = (id: string) =>
    Math.max(
      0,
      state.cards[id].temporaryMods.some((m) => m.useDefenseForClashDamage)
        ? effectiveDefense(state, id)
        : effectiveAttack(state, id),
    );
  const dealAs = (dealer: Dealer, targets: readonly string[]): void => {
    const amount = dealerAmount(dealer.id);
    if (amount <= 0 || !isCombatantInPlay(state, dealer.id)) return;
    const dealerContext: EffectContext = {
      state,
      playerId: dealer.controller,
      sourceId: dealer.id,
    };
    for (const targetId of targets) {
      if (targetId === dealer.id) continue;
      // Victory uses last-known attachments after defeat has detached them.
      const eventWeaponIds = Object.values(state.cards)
        .filter((card) => {
          const definition = getDefinition(state, card.instanceId);
          return card.attachedTo === targetId && matchesSubtypes(definition, ["weapon"]);
        })
        .map((card) => card.instanceId);
      const dealt = dealTo(state, dealer, targetId, amount, dealerContext, true);
      if (dealt > 0)
        damageLog.push({ dealerId: dealer.id, targetId, amount: dealt, eventWeaponIds });
    }
  };

  const attackerTargets = (): readonly string[] =>
    wasObstructed ? aliveObstructors : targetInPlay ? [clash.targetId] : [];

  if (state.pendingChoices.length) return;
  const earlyTier = superspeedApplies && !resolution.superspeedResolved;
  const currentDealers = earlyTier ? ssDealers : simultaneousDealers;

  // 610.7: reserve each finite barrier across the simultaneous sources before
  // dealing any of their damage. The protected object's controller chooses.
  const incoming: Record<string, Record<string, number>> = {};
  for (const dealer of currentDealers) {
    if (!isCombatantInPlay(state, dealer.id)) continue;
    for (const targetId of dealer.id === attackerId ? attackerTargets() : [attackerId]) {
      if (targetId === dealer.id || !isCombatantInPlay(state, targetId)) continue;
      const amount = damageAmountBeforePrevention(
        state,
        targetId,
        dealerAmount(dealer.id) +
          (getDefinition(state, targetId).cardType === "contender"
            ? keywordValue(state, dealer.id, "brutal")
            : 0),
        "clash",
        { state, playerId: dealer.controller, sourceId: dealer.id },
      );
      if (amount > 0) (incoming[targetId] ??= {})[dealer.id] = amount;
    }
  }
  // 610.1/610.5: choices and their additional effects finish before damage is dealt.
  for (const [targetId, sourceAmounts] of Object.entries(incoming)) {
    for (const [dealerId, amount] of Object.entries(sourceAmounts)) {
      const prefix = `${earlyTier ? "early" : "normal"}:${dealerId}:${targetId}:`;
      reserveFirstClashPrevention(state, targetId, amount, prefix, resolution);
      const remaining = amount - paidPreventionAmount(resolution.paidPreventionDecisions, prefix);
      if (remaining <= 0) {
        delete sourceAmounts[dealerId];
        continue;
      }
      sourceAmounts[dealerId] = remaining;
      if (
        offerPaidDamagePrevention(
          state,
          targetId,
          dealerId,
          "clash",
          remaining,
          resolution.paidPreventionDecisions,
          prefix,
        )
      )
        return;
      if (
        clash.preventAllDamage ||
        state.cards[dealerId].temporaryMods.some((mod) => mod.preventDealtClashDamage)
      )
        delete sourceAmounts[dealerId];
    }
    if (isDamagePrevented(state, targetId, "clash")) delete incoming[targetId];
  }
  const recipients = Object.entries(incoming).filter(([, sources]) =>
    Object.values(sources).some((amount) => amount > 0),
  );
  // A single-recipient tier can reserve either barrier first, including when
  // several sources deal simultaneously. Broader pool interleaving is separate.
  if (recipients.length === 1) {
    const [targetId, sources] = recipients[0];
    const local = state.cards[targetId].temporaryMods.filter(
      (mod) =>
        mod.damageBarrier &&
        mod.damageBarrier.remaining > 0 &&
        mod.damageBarrier.damageType !== "non-clash",
    );
    const shared = state.sharedDamageBarriers.filter(
      (barrier) =>
        barrier.remaining > 0 &&
        Object.entries(sources).some(
          ([id, amount]) => amount > 0 && sharedBarrierApplies(state, barrier, "clash", id),
        ),
    );
    if (
      local.length === 1 &&
      shared.length === 1 &&
      resolution.sharedBarrierFirst[targetId] === undefined
    ) {
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "option",
        playerId: state.cards[targetId].controller,
        sourceId: targetId,
        prompt: `Choose the prevention order for ${getDefinition(state, targetId).name}`,
        options: [
          { id: "local", label: "Local barrier first" },
          { id: "shared", label: "Shared barrier first" },
        ],
        effects: [],
        sharedClashBarrierOrder: { targetId },
      });
      return;
    }
  }
  const reserveLocal = (
    targetId: string,
    sourceAmounts: Record<string, number>,
    onlyIndex?: number,
  ): boolean => {
    const allocations = (resolution.barrierAllocations[targetId] ??= {});
    const mods = state.cards[targetId].temporaryMods;
    const applicable = mods.flatMap((mod, index) =>
      (onlyIndex === undefined || index === onlyIndex) &&
      mod.damageBarrier &&
      mod.damageBarrier.remaining > 0 &&
      mod.damageBarrier.damageType !== "non-clash"
        ? [index]
        : [],
    );
    const order = (resolution.barrierOrder[targetId] ??= []);
    for (let position = 0; position < applicable.length; position++) {
      const damageLeft = Object.values(sourceAmounts).reduce(
        (sum, amount) => sum + Math.max(0, amount),
        0,
      );
      if (damageLeft <= 0) break;
      if (onlyIndex === undefined && order[position] === undefined) {
        const remaining = applicable.filter((index) => !order.includes(index));
        const durations = new Set(
          remaining.map(
            (index) =>
              `${mods[index].expires}:${mods[index].grantedBy ?? ""}:${mods[index].skipCurrentClash ?? false}`,
          ),
        );
        const protectionLeft = remaining.reduce(
          (sum, index) => sum + (mods[index].damageBarrier?.remaining ?? 0),
          0,
        );
        if (durations.size > 1 && protectionLeft > damageLeft) {
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "target",
            playerId: state.cards[targetId].controller,
            sourceId: targetId,
            prompt: `Choose the next damage barrier for ${getDefinition(state, targetId).name}`,
            candidates: remaining.map((index) => String(index)),
            effects: [],
            damageBarrierOrder: { targetId },
          });
          return false;
        }
        order.push(remaining[0]);
      }
      const barrierIndex = onlyIndex ?? order[position];
      const barrier = mods[barrierIndex].damageBarrier;
      if (!barrier) continue;
      const available = Object.entries(sourceAmounts).filter(([, amount]) => amount > 0);
      const total = Math.min(
        barrier.remaining,
        available.reduce((sum, [, amount]) => sum + amount, 0),
      );
      if (total <= 0) continue;
      if (!allocations[barrierIndex]) {
        if (
          available.length > 1 &&
          total < available.reduce((sum, [, amount]) => sum + amount, 0)
        ) {
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "division",
            playerId: state.cards[targetId].controller,
            sourceId: targetId,
            prompt: `Choose which sources' clash damage ${getDefinition(state, targetId).name} prevents`,
            total,
            candidates: available.map(([sourceId]) => sourceId),
            maxTargets: available.length,
            prevention: { targetId, barrierIndex, sourceAmounts: { ...sourceAmounts } },
          });
          return false;
        }
        const allocation: Record<string, number> = {};
        let left = total;
        for (const [sourceId, amount] of available) {
          const prevented = Math.min(left, amount);
          if (prevented > 0) allocation[sourceId] = prevented;
          left -= prevented;
        }
        allocations[barrierIndex] = allocation;
      }
      for (const [sourceId, amount] of Object.entries(allocations[barrierIndex]))
        sourceAmounts[sourceId] -= amount;
    }
    return true;
  };
  const reserveShared = (barrier: MatchState["sharedDamageBarriers"][number]): boolean => {
    if (barrier.remaining <= 0 || barrier.damageType === "non-clash") return true;
    const eligibleIncoming = Object.fromEntries(
      Object.entries(incoming).map(([id, sources]) => [
        id,
        Object.fromEntries(
          Object.entries(sources).filter(([sourceId]) =>
            sharedBarrierApplies(state, barrier, "clash", sourceId),
          ),
        ),
      ]),
    );
    const amounts: Record<string, number> = {};
    for (const [id, sources] of Object.entries(eligibleIncoming)) {
      const amount = Object.values(sources).reduce((sum, value) => sum + Math.max(0, value), 0);
      if (amount > 0) amounts[id] = amount;
    }
    const totalIncoming = Object.values(amounts).reduce((sum, amount) => sum + amount, 0);
    const total = Math.min(barrier.remaining, totalIncoming);
    if (total <= 0) return true;
    if (!resolution.sharedBarrierTargets[barrier.id]) {
      const available = Object.entries(amounts);
      if (available.length > 1 && total < totalIncoming) {
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          kind: "division",
          playerId: barrier.controller,
          sourceId: barrier.sourceId,
          prompt: "Allocate shared Clash damage prevention among the recipients",
          candidates: available.map(([id]) => id),
          maxTargets: available.length,
          total,
          sharedClashPrevention: { barrierId: barrier.id, amounts },
        });
        return false;
      }
      let left = total;
      const allocation: Record<string, number> = {};
      for (const [id, amount] of available) {
        const prevented = Math.min(left, amount);
        if (prevented > 0) allocation[id] = prevented;
        left -= prevented;
      }
      resolution.sharedBarrierTargets[barrier.id] = allocation;
    }
    const allocations = (resolution.sharedBarrierAllocations[barrier.id] ??= {});
    for (const [targetId, reserved] of Object.entries(
      resolution.sharedBarrierTargets[barrier.id],
    )) {
      const sources = eligibleIncoming[targetId] ?? {};
      const available = Object.entries(sources).filter(([, amount]) => amount > 0);
      if (!allocations[targetId]) {
        if (available.length > 1 && reserved < (amounts[targetId] ?? 0)) {
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "division",
            playerId: state.cards[targetId].controller,
            sourceId: barrier.sourceId,
            prompt: `Choose which sources' Clash damage to ${getDefinition(state, targetId).name} is prevented`,
            candidates: available.map(([id]) => id),
            maxTargets: available.length,
            total: reserved,
            sharedClashPrevention: { barrierId: barrier.id, targetId, amounts: { ...sources } },
          });
          return false;
        }
        let left = reserved;
        const allocation: Record<string, number> = {};
        for (const [id, amount] of available) {
          const prevented = Math.min(left, amount);
          if (prevented > 0) allocation[id] = prevented;
          left -= prevented;
        }
        allocations[targetId] = allocation;
      }
      for (const [id, prevented] of Object.entries(allocations[targetId]))
        incoming[targetId][id] = Math.max(0, (incoming[targetId][id] ?? 0) - prevented);
    }
    return true;
  };

  // Single-recipient pools can interleave freely. Replay reservations in the
  // saved order on each resume, without spending any protection before C6.
  const single = recipients.length === 1 ? recipients[0] : undefined;
  const mixedCandidates = single
    ? [
        ...state.cards[single[0]].temporaryMods.flatMap((mod, index) =>
          mod.damageBarrier &&
          mod.damageBarrier.remaining > 0 &&
          mod.damageBarrier.damageType !== "non-clash"
            ? [`barrier-${index}`]
            : [],
        ),
        ...state.sharedDamageBarriers
          .filter(
            (barrier) =>
              barrier.remaining > 0 &&
              Object.entries(single[1]).some(
                ([id, amount]) => amount > 0 && sharedBarrierApplies(state, barrier, "clash", id),
              ),
          )
          .map((barrier) => barrier.id),
      ]
    : [];
  const sharedCandidates = state.sharedDamageBarriers.filter((barrier) =>
    mixedCandidates.includes(barrier.id),
  );
  const sharedScopes = new Set(
    sharedCandidates.map((barrier) => JSON.stringify([barrier.damageType, barrier.source])),
  );
  const mixed =
    single &&
    sharedCandidates.length > 0 &&
    mixedCandidates.length > 1 &&
    ((mixedCandidates.length > 2 && mixedCandidates.some((id) => id.startsWith("barrier-"))) ||
      sharedScopes.size > 1);
  if (mixed) {
    const [targetId, sources] = single;
    const order = (resolution.mixedBarrierOrder[targetId] ??= []);
    for (let position = 0; ; position++) {
      const remaining = mixedCandidates.filter(
        (id) =>
          !order.slice(0, position).includes(id) &&
          (id.startsWith("barrier-")
            ? Object.values(sources).some((amount) => amount > 0)
            : Object.entries(sources).some(
                ([sourceId, amount]) =>
                  amount > 0 &&
                  state.sharedDamageBarriers.some(
                    (barrier) =>
                      barrier.id === id && sharedBarrierApplies(state, barrier, "clash", sourceId),
                  ),
              )),
      );
      if (!remaining.length) break;
      if (order[position] === undefined) {
        if (remaining.length > 1) {
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "option",
            playerId: state.cards[targetId].controller,
            sourceId: targetId,
            prompt: `Choose the next prevention barrier for ${getDefinition(state, targetId).name}`,
            options: remaining.map((id) => {
              const barrier = state.sharedDamageBarriers.find((entry) => entry.id === id);
              return {
                id,
                label: barrier
                  ? getDefinition(state, barrier.sourceId).name
                  : `Local barrier ${Number(id.slice(8)) + 1}`,
              };
            }),
            effects: [],
            mixedClashBarrierOrder: { targetId },
          });
          return;
        }
        order.push(remaining[0]);
      }
      const id = order[position];
      if (id.startsWith("barrier-")) {
        if (!reserveLocal(targetId, sources, Number(id.slice(8)))) return;
      } else {
        const barrier = state.sharedDamageBarriers.find((barrier) => barrier.id === id);
        if (barrier && !reserveShared(barrier)) return;
      }
    }
  } else {
    for (const [targetId, sources] of Object.entries(incoming)) {
      if (!resolution.sharedBarrierFirst[targetId] && !reserveLocal(targetId, sources)) return;
    }
    for (const barrier of state.sharedDamageBarriers) if (!reserveShared(barrier)) return;
    for (const [targetId, sources] of Object.entries(incoming)) {
      if (resolution.sharedBarrierFirst[targetId] && !reserveLocal(targetId, sources)) return;
    }
  }

  // Superspeed damage is an earlier tier. Its barriers are allocated before
  // damage, then later-tier allocation sees only the barrier amount left.
  if (earlyTier) {
    for (const dealer of ssDealers) {
      const targets = dealer.id === attackerId ? attackerTargets() : [attackerId];
      dealAs(dealer, targets);
      for (const targetId of targets) if (targetId !== dealer.id) defeatIfLethal(state, targetId);
    }
    resolution.superspeedResolved = true;
    resolution.barrierAllocations = {};
    resolution.barrierOrder = {};
    resolution.sharedBarrierFirst = {};
    resolution.mixedBarrierOrder = {};
    resolution.sharedBarrierTargets = {};
    resolution.sharedBarrierAllocations = {};
    if (!state.pendingChoices.length) resolveClashDamage(state);
    return;
  }
  resolution.superspeedResolved = true;

  // The remaining assignments resolve simultaneously (504.2f).
  for (const dealer of simultaneousDealers) {
    dealAs(dealer, dealer.id === attackerId ? attackerTargets() : [attackerId]);
  }

  if (
    wasObstructed &&
    resolution.hadObstructors &&
    effectiveKeywords(state, attackerId).includes("breakthrough") &&
    isCombatantInPlay(state, clash.targetId)
  ) {
    const excess = Math.max(0, resolution.attackerAttack - resolution.obstructorTotalDefense);
    if (excess > 0) {
      // Rule 704.4c - excess clash damage hits the defending Contender.
      const contenderId = state.players[defender].contenderId;
      logMove(state, {
        type: "clash.breakthrough",
        message: `${excess} excess damage breaks through to the defending Contender.`,
        public: true,
      });
      // Rule 704.23c - Breakthrough excess is Contender damage, so Brutal
      // adds here too.
      const dealt = dealTo(
        state,
        { id: attackerId, controller: attacker.controller },
        contenderId,
        excess,
        attackerContext,
      );
      if (dealt > 0)
        damageLog.push({
          dealerId: attackerId,
          targetId: contenderId,
          amount: dealt,
          eventWeaponIds: [],
        });
    }
  }

  // Trigger eligibility sees the complete simultaneous damage assignment,
  // including health thresholds reached by the dealer's counterstrike.
  for (const pair of damageLog) {
    if (getDefinition(state, pair.targetId).cardType !== "contender") continue;
    const dealer = state.cards[pair.dealerId];
    if (!dealer || dealer.controller === state.cards[pair.targetId].controller) continue;
    fireTriggers(
      state,
      {
        event: "dealtClashDamageToContender",
        sourceId: pair.dealerId,
        eventCardId: pair.targetId,
        amount: pair.amount,
      },
      { state, playerId: dealer.controller, sourceId: pair.dealerId },
      { includeSources: [pair.dealerId] },
    );
    fireTriggers(
      state,
      {
        event: "dealtDamageToContender",
        sourceId: pair.dealerId,
        eventCardId: pair.targetId,
        amount: pair.amount,
        combatKind: "clash",
      },
      { state, playerId: dealer.controller, sourceId: pair.dealerId },
      { includeSources: [pair.dealerId] },
    );
  }
  checkStateBasedActions(state, state.activePlayer);

  // Rule 504.2f.1 - Trigger-Victory resolves during the Damage Step for each
  // source that defeated an opposing Clash card (117.5).
  const victoryPairs = damageLog.filter(
    (pair) =>
      state.cards[pair.targetId] &&
      (["oblivion", "banished"].includes(state.cards[pair.targetId].zone) ||
        state.pendingDefeats.some((defeat) => defeat.cardId === pair.targetId)),
  );
  for (const pair of victoryPairs) {
    const dealer = state.cards[pair.dealerId];
    if (!dealer || !isCombatantInPlay(state, pair.dealerId)) continue;
    fireTriggers(
      state,
      {
        event: "victory",
        sourceId: pair.dealerId,
        eventCardId: pair.targetId,
        eventWeaponIds: pair.eventWeaponIds,
      },
      { state, playerId: dealer.controller, sourceId: pair.dealerId },
      { includeSources: [pair.dealerId] },
    );
  }
  checkStateBasedActions(state, state.activePlayer);

  resolution.completed = true;

  // Rule 504.2g: Damage-Step triggers and their choices resolve before cleanup.
  // The public command boundary ends this clash once those effects settle.
}

/** Resolve before assigning finite barriers. Store both the attempt and its
 * prevention across choices, including a zero-pip card. Breakthrough has a
 * separate assignment after obstruction and must use the same event. */
function reserveFirstClashPrevention(
  state: MatchState,
  targetId: string,
  amount: number,
  prefix: string,
  resolution: NonNullable<ClashState["damageResolution"]>,
) {
  if (
    amount <= 0 ||
    state.firstClashDamageThisTurn?.[targetId] ||
    !activeStaticAbilities(state).some(
      ({ source, ability }) =>
        source.instanceId === targetId && ability.diminishToPreventFirstClashDamage,
    )
  )
    return;
  (state.firstClashDamageThisTurn ??= {})[targetId] = true;
  const playerId = state.cards[targetId].controller;
  const top = state.deckOrder[playerId][0];
  const ctx: EffectContext = { state, playerId, sourceId: targetId };
  executeEffects([{ type: "diminish", amount: 1, controller: "friendly" }], ctx);
  if (!top || !ctx.movedCount) return;
  const prevented = Math.min(amount, specificResourceCost(state, top));
  if (!prevented) return;
  (resolution.paidPreventionDecisions ??= {})[prefix + "diminished"] = prevented;
  logMove(state, {
    type: "effect.prevent",
    message: `${getDefinition(state, targetId).name} prevents ${prevented} clash damage.`,
    public: true,
  });
}

function dealTo(
  state: MatchState,
  dealer: { readonly id: string; readonly controller: PlayerId },
  targetId: string,
  amount: number,
  ctx: EffectContext,
  allocatedBatch = false,
): number {
  const resolution = state.clash?.damageResolution;
  const tier = resolution?.superspeedApplies && !resolution.superspeedResolved ? "early" : "normal";
  const paidPrefix = `${tier}:${dealer.id}:${targetId}:`;
  // Rule 704.23c - Brutal {X}: clash damage to a Contender adds X.
  let applied = amount;
  if (getDefinition(state, targetId).cardType === "contender") {
    applied += keywordValue(state, dealer.id, "brutal");
  }
  if (!allocatedBatch && resolution) {
    reserveFirstClashPrevention(
      state,
      targetId,
      damageAmountBeforePrevention(state, targetId, applied, "clash", ctx),
      paidPrefix,
      resolution,
    );
  }
  const prepaidPrevention = paidPreventionAmount(resolution?.paidPreventionDecisions, paidPrefix);
  if (prepaidPrevention === Infinity) return 0;
  const allocations = state.clash?.damageResolution?.barrierAllocations[targetId];
  const barrierAllocation = allocations
    ? Object.fromEntries(
        Object.entries(allocations).map(([index, allocation]) => [
          index,
          allocation[dealer.id] ?? 0,
        ]),
      )
    : undefined;
  const dealt = applyDamage(state, targetId, applied, "clash", ctx, {
    prepaidPrevention,
    deferChallenge: true,
    barrierAllocation,
    preventionOrder:
      allocatedBatch && resolution?.mixedBarrierOrder[targetId]
        ? resolution.mixedBarrierOrder[targetId]
        : allocatedBatch && resolution?.sharedBarrierFirst[targetId]
          ? [
              ...Object.keys(resolution.sharedBarrierAllocations),
              ...Object.keys(allocations ?? {}).map((index) => `barrier-${index}`),
            ]
          : undefined,
    sharedBarrierAllocation: allocatedBatch
      ? Object.fromEntries(
          Object.entries(resolution?.sharedBarrierAllocations ?? {}).map(([id, allocations]) => [
            id,
            allocations[targetId]?.[dealer.id] ?? 0,
          ]),
        )
      : undefined,
  });
  const target = state.cards[targetId];
  if (!target || dealt <= 0) return 0;
  if (
    effectiveKeywords(state, dealer.id).includes("necrotic") &&
    getDefinition(state, targetId).cardType === "clash"
  ) {
    // Rule 704.11c - any nonzero clash damage from Necrotic is lethal after the clash.
    target.necroticMarked = true;
  }
  const recover = keywordValue(state, dealer.id, "recover");
  if (recover > 0) {
    gainContenderHealth(state, dealer.controller, recover, dealer.id);
  }
  fireTriggers(
    state,
    { event: "dealtClashDamage", sourceId: dealer.id, eventCardId: targetId, amount: dealt },
    ctx,
  );
  return dealt;
}

/** Post-clash cleanup: Necrotic sends, defense resets, return to Primary (504.2f). */
export function endClash(state: MatchState): void {
  // 603.7, 607.2. A consumed barrier still carries its end-of-Clash trigger.
  for (const barrier of state.sharedDamageBarriers) {
    if (!barrier.putOnBottomIfNoDamage || !barrier.dealer || barrier.expires !== "endOfClash")
      continue;
    const { cardId, version } = barrier.dealer;
    const card = state.cards[cardId];
    if (
      !card ||
      card.zone !== "clash" ||
      card.dealtDamageThisClash ||
      (card.objectVersion ?? 0) !== version
    )
      continue;
    const text = "Put the attacker on the bottom of its owner's deck if it dealt no damage.";
    state.pendingTriggers.push({
      id: `trigger-${state.nextStandbyNumber++}`,
      controller: barrier.controller,
      sourceId: barrier.sourceId,
      text,
      ability: {
        kind: "triggered",
        text,
        trigger: { event: "endOfClash" },
        effects: [{ type: "returnToDeckBottom", target: { type: "eventCard", zones: ["clash"] } }],
      },
      context: {
        playerId: barrier.controller,
        sourceId: barrier.sourceId,
        eventCardId: cardId,
        eventCardObjectVersion: version,
      },
    });
  }
  state.sharedDamageBarriers = state.sharedDamageBarriers.filter((b) => b.expires !== "endOfClash");
  state.delayedDefeatTriggers = state.delayedDefeatTriggers.filter((t) => !t.thisClashOnly);
  const delayed = Object.values(state.cards).map((card) => ({
    card,
    scheduled: card.sendAfterClash,
    readies: card.readyAfterClash ?? [],
    unattachments: card.detachAfterClash ?? [],
  }));
  const marked = Object.values(state.cards).filter((card) => card.necroticMarked);
  for (const card of Object.values(state.cards)) {
    card.clashDamage = 0;
    delete card.dealtDamageThisClash;
    card.necroticMarked = false;
    card.sendAfterClash = undefined;
    card.readyAfterClash = undefined;
    card.detachAfterClash = undefined;
    for (const [counter, amount] of Object.entries(card.removeCountersAfterClash ?? {})) {
      const before = card.counters[counter] ?? 0;
      card.counters[counter] = Math.max(0, before - amount);
      logMove(state, {
        type: "effect.counters",
        message: `${before - card.counters[counter]} ${counter} counter(s) removed from ${getDefinition(state, card.instanceId).name} after the Clash.`,
        public: true,
      });
    }
    card.removeCountersAfterClash = undefined;
    card.temporaryMods = card.temporaryMods.flatMap((mod) => {
      if (mod.expires === "endOfClash") return [];
      if (mod.expires === "endOfNextClashThisTurn" || mod.expires === "endOfNextClash") {
        return mod.skipCurrentClash
          ? [{ ...mod, skipCurrentClash: false, expires: "endOfClash" as const }]
          : [];
      }
      return [mod];
    });
  }
  // Rule 117.2a - non-clash damage dealt during the Clash Phase expires when
  // the phase ends and play returns to Primary.
  for (const card of Object.values(state.cards)) {
    card.phaseDamage = card.turnPhaseDamage ?? 0;
  }
  state.clash = null;
  if (state.phase.name === "clash") {
    state.phase = { name: "primary" };
  }
  fireTriggers(
    state,
    { event: "endOfClash" },
    {
      state,
      playerId: state.activePlayer,
      sourceId: state.players[state.activePlayer].contenderId,
    },
  );
  // 603.7: these delayed effects are independent of the source and current
  // controller. Queue the whole batch for normal APNAP trigger resolution.
  for (const { card, unattachments } of delayed) {
    for (const scheduled of unattachments) {
      state.pendingTriggers.push({
        id: `trigger-${state.nextStandbyNumber++}`,
        controller: scheduled.playerId,
        sourceId: scheduled.sourceId,
        text: "At the end of this Clash, unattach that Weapon.",
        ability: {
          kind: "triggered",
          text: "At the end of this Clash, unattach that Weapon.",
          trigger: { event: "endOfClash" },
          effects: [
            { type: "detach", target: { type: "selected", zones: ["clash", "accessory"] } },
          ],
        },
        context: {
          playerId: scheduled.playerId,
          sourceId: scheduled.sourceId,
          selectedCardIds: [card.instanceId],
        },
      });
    }
  }
  // 504.8: after-clash effects resolve in the next Primary Phase.
  for (const { card, scheduled } of delayed) {
    if (scheduled && card.zone === "clash") {
      if (scheduled.sourceId === card.instanceId && isAttachedEmpowerment(state, card)) {
        executeEffects([{ type: "endEmpowerment", destination: "oblivion" }], {
          state,
          playerId: scheduled.playerId,
          sourceId: scheduled.sourceId,
        });
        continue;
      }
      executeEffects(
        [{ type: "sendToOblivion", target: { type: "bound", binding: "afterClashTarget" } }],
        {
          state,
          playerId: scheduled.playerId,
          sourceId: scheduled.sourceId,
          bindings: { afterClashTarget: card.instanceId },
        },
      );
    }
  }
  for (const card of marked) {
    if (card.zone === "clash") {
      const definition = getDefinition(state, card.instanceId);
      moveCardToZone(state, card.instanceId, "oblivion", undefined, "send");
      if (card.zone === "clash") {
        logMove(state, {
          type: "clash.necroticPrevented",
          message: `${definition.name} can't be sent to Oblivion by Necrotic.`,
          public: true,
        });
        continue;
      }
      logMove(state, {
        type: "clash.necrotic",
        message: `${definition.name} is sent to Oblivion by Necrotic.`,
        public: true,
      });
    }
  }
  for (const { card, readies } of delayed) {
    if (!readies.length || card.zone !== "clash" || card.ready) continue;
    card.ready = true;
    logMove(state, {
      type: "effect.ready",
      message: `${getDefinition(state, card.instanceId).name} readies after the clash.`,
      public: true,
    });
  }
}

/** 504.4 - if the attack target left play and nothing obstructs, no damage is dealt. */
export function checkClashIntegrity(state: MatchState): void {
  const clash = state.clash;
  if (!clash || state.phase.name !== "clash") return;
  if (clash.step === "damage") return;
  if (clash.attackNegated) {
    endClash(state);
    return;
  }
  if (
    !isCombatantInPlay(state, clash.attackerId) ||
    state.cards[clash.attackerId]?.controller !== state.activePlayer
  ) {
    endClash(state);
    return;
  }
  const targetGone = !isCombatantInPlay(state, clash.targetId);
  if (targetGone && clash.obstructors.length === 0) {
    logMove(state, {
      type: "clash.targetGone",
      message: "The attack target left play; no clash damage is dealt.",
      public: true,
    });
    endClash(state);
  }
}

/** CR 611.2a-f. Validate the actual attack, including target and priority restrictions.
 * The validation path never checks ordering recursively or pays an attack cost. */
export function ableForcedAttackCard(state: MatchState, playerId: PlayerId): string | undefined {
  for (const card of Object.values(state.cards)) {
    if (card.controller !== playerId || !card.ready) continue;
    const forced = card.temporaryMods.find((m) => m.forcedAttack)?.forcedAttack;
    if (
      forced &&
      isCombatantInPlay(state, forced.victimId) &&
      initiateClash(state, playerId, card.instanceId, forced.victimId, true) === null
    )
      return card.instanceId;
  }
  return undefined;
}

function mandatoryAttackIds(state: MatchState) {
  const requiredIds = new Set(
    Object.values(state.cards)
      .filter((card) => card.temporaryMods.some((mod) => mod.mustAttackOnTurn === state.turnNumber))
      .map((card) => card.instanceId),
  );
  for (const view of activeStaticAbilities(state)) {
    const requirement = view.ability.mustAttack;
    if (!requirement) continue;
    const ids =
      requirement === true
        ? [view.source.instanceId]
        : resolveEffectTargets(state, requirement, {
            state,
            playerId: view.source.controller,
            sourceId: view.source.instanceId,
          });
    for (const id of ids) requiredIds.add(id);
  }
  return requiredIds;
}
export function ableMandatoryAttackCard(
  state: MatchState,
  playerId: PlayerId,
  requiredIds = mandatoryAttackIds(state),
): string | undefined {
  for (const id of requiredIds) {
    const card = state.cards[id];
    if (!card?.ready || card.controller !== playerId || !isCombatantInPlay(state, id)) continue;
    for (const target of Object.values(state.cards))
      if (
        target.controller !== playerId &&
        isCombatantInPlay(state, target.instanceId) &&
        initiateClash(state, playerId, card.instanceId, target.instanceId, true) === null
      )
        return card.instanceId;
  }
  return undefined;
}

/** Clash-step `pass` transitions (504.2b-e). */
export function passClashStep(state: MatchState, playerId: PlayerId): string | null {
  const clash = state.clash;
  if (!clash || state.phase.name !== "clash") return null;
  const defender = opponentOf(state.activePlayer);
  const attackerPriority =
    clash.step === "attackerBuff" ||
    (clash.step === "beforeDamage" && !clash.attackerPassedBeforeDamage);
  const defenderPriority =
    clash.step === "counter" ||
    clash.step === "obstruct" ||
    clash.step === "defenderBuff" ||
    (clash.step === "beforeDamage" && clash.attackerPassedBeforeDamage);
  if (!attackerPriority && !defenderPriority) return "There is no priority to pass in this step.";
  if (playerId !== (attackerPriority ? state.activePlayer : defender))
    return "Only the player with priority may pass this Clash step (504.2b-f).";
  if (clash.attackNegated) {
    endClash(state);
    return null;
  }
  switch (clash.step) {
    case "attack":
      return null;
    case "counter":
      if (playerId === defender) clash.step = "obstruct";
      return null;
    case "obstruct":
      if (playerId === defender) {
        const error = declareObstructors(state, playerId, []);
        if (error) return error;
        for (const card of Object.values(state.cards)) card.distracted = false;
      }
      return null;
    case "attackerBuff":
      if (playerId === state.activePlayer) clash.step = "defenderBuff";
      return null;
    case "defenderBuff":
      if (playerId === defender) {
        // Rule 504.2f (v8.0) - C6.1: after the defender's buff step, the
        // attacking player gains priority for effects before damage.
        clash.step = "beforeDamage";
        clash.attackerPassedBeforeDamage = false;
        // 504.2f, Appendix B (VTD1-011). Only actual damage dealers participate.
        const combatants = [
          clash.attackerId,
          ...(clash.obstructors.length ? clash.obstructors : [clash.targetId]),
        ];
        for (const id of combatants) {
          if (
            !isCombatantInPlay(state, id) ||
            !Object.values(state.cards).some((c) => c.attachedTo === id)
          )
            continue;
          fireTriggers(
            state,
            { event: "hostBeforeClashDamage", sourceId: id, eventCardId: id },
            { state, playerId: state.cards[id].controller, sourceId: id },
          );
        }
      }
      return null;
    case "beforeDamage": {
      // Rule 504.2f (v8.0) - damage proceeds only once all effects have
      // resolved and ALL players have passed priority: the attacker first,
      // then the defender.
      if (playerId === state.activePlayer) {
        clash.attackerPassedBeforeDamage = true;
      } else if (clash.attackerPassedBeforeDamage) {
        resolveClashDamage(state);
      }
      return null;
    }
    case "damage":
      return null;
  }
}
