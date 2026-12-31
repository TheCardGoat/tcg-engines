import { dealDamage } from "./damage.ts";
import { aspectPenalty } from "./play-cost.ts";
import { spendResources } from "./costs.ts";
import type { SwuEffect, SwuChoice, SwuAttackModifier } from "@tcg/star-wars-unlimited-types";
import { enqueue } from "./resolution.ts";
import {
  baseFor,
  unitRuleActive,
  isUnitInPlay,
  dealsCombatDamageFirst,
  effectiveAttackRestrictions,
  effectiveHp,
  effectiveKeywords,
  effectivePower,
  getDefinition,
  logMove,
  moveCardToZone,
} from "./state.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

export interface CombatResult {
  readonly success: boolean;
  readonly error?: string;
}

type ResolveAttackOptions = SwuAttackModifier;

function dealCombatDamage(
  state: MatchState,
  source: RuntimeCard,
  card: RuntimeCard,
  amount: number,
) {
  return dealDamage(state, card, amount, source.controller, {
    combat: true,
    sourceId: source.instanceId,
  });
}

function arenaOf(card: { zone: string }): "groundArena" | "spaceArena" | null {
  if (card.zone === "groundArena" || card.zone === "spaceArena") return card.zone;
  return null;
}

function blocksBySentinel(
  state: MatchState,
  attacker: { zone: string; controller: PlayerId },
  defender: { instanceId: string; zone: string },
): boolean {
  const defenderCard = state.cards[defender.instanceId];
  if (defenderCard && effectiveKeywords(state, defenderCard).includes("sentinel")) return false;
  const attackArena = arenaOf(attacker);
  if (!attackArena) return false;
  return Object.values(state.cards).some(
    (card) =>
      card.controller !== attacker.controller &&
      card.zone === attackArena &&
      isUnitInPlay(state, card) &&
      effectiveKeywords(state, card).includes("sentinel"),
  );
}

function defeatLethalUnits(state: MatchState, playerId: PlayerId): void {
  for (const card of Object.values(state.cards)) {
    if (isUnitInPlay(state, card) && card.damage >= effectiveHp(state, card)) {
      moveCardToZone(state, card.instanceId, "discard");
      logMove(state, {
        playerId,
        type: "framework.defeat",
        message: `${card.instanceId} is defeated by combat damage.`,
        public: true,
      });
    }
  }
}

export function checkAttack(
  state: MatchState,
  playerId: PlayerId,
  attackerId: string,
  defenderId: string,
  options: ResolveAttackOptions = {},
): CombatResult {
  if (state.combat) return { success: false, error: "An attack is already resolving." };
  const attacker = state.cards[attackerId];
  const defender = state.cards[defenderId];
  if (!attacker || attacker.controller !== playerId) {
    return { success: false, error: "Attacker is not controlled by player." };
  }
  if (!defender || defender.controller === playerId) {
    return { success: false, error: "Defender must be controlled by the opponent." };
  }
  if (!isUnitInPlay(state, attacker)) return { success: false, error: "Only units can attack." };
  if (defender !== baseFor(state, defender.controller) && !isUnitInPlay(state, defender))
    return { success: false, error: "Only units and bases can be attacked." };
  const crossArena = options.support?.abilities.some(
    (a) =>
      a.kind === "constant" &&
      a.effects?.some((e) => e.type === "unitRule" && e.rule === "bothArenas"),
  );
  if (
    defender.zone !== "base" &&
    attacker.zone !== defender.zone &&
    !crossArena &&
    !unitRuleActive(state, attacker, "bothArenas")
  )
    return { success: false, error: "Attacker and defender must be in the same arena." };
  const attackRestrictions = effectiveAttackRestrictions(state, attacker);
  if (attackRestrictions.includes("cannotAttack")) {
    return { success: false, error: "Attacker cannot attack." };
  }
  if (
    defender.zone === "base" &&
    (options.unitsOnly || attackRestrictions.includes("cannotAttackBases"))
  ) {
    return { success: false, error: "Attacker cannot attack bases." };
  }
  const attackerKeywords = effectiveKeywords(state, attacker);
  const defenderKeywords = effectiveKeywords(state, defender);
  if (!options.ignoreExhausted && attacker.exhausted)
    return { success: false, error: "Attacker is exhausted." };
  if (
    defenderKeywords.includes("hidden") &&
    (defender.playedThisPhase || defender.deployedThisPhase) &&
    !defenderKeywords.includes("sentinel")
  ) {
    return { success: false, error: "Defender is hidden." };
  }
  if (
    options.keyword !== "saboteur" &&
    !options.support?.keywords.some((entry) => entry.keyword === "saboteur") &&
    !attackerKeywords.includes("saboteur") &&
    blocksBySentinel(state, attacker, defender)
  ) {
    return { success: false, error: "A Sentinel unit must be attacked first." };
  }

  return { success: true };
}

export function legalDefenders(
  state: MatchState,
  attacker: RuntimeCard,
  ambush = false,
  modifier?: SwuAttackModifier,
) {
  const bases = !ambush || unitRuleActive(state, attacker, "ambushBases");
  return Object.values(state.cards).filter(
    (defender) =>
      (bases || defender.zone !== "base") &&
      checkAttack(state, attacker.controller, attacker.instanceId, defender.instanceId, {
        ...modifier,
        ignoreExhausted: ambush || modifier?.ignoreExhausted,
      }).success,
  );
}
export function resolveAttack(
  state: MatchState,
  playerId: PlayerId,
  attackerId: string,
  defenderId: string,
  options: ResolveAttackOptions = {},
): CombatResult {
  const result = checkAttack(state, playerId, attackerId, defenderId, options);
  if (!result.success) return result;
  const attacker = state.cards[attackerId];
  const defender = state.cards[defenderId];
  attacker.attacksThisPhase = (attacker.attacksThisPhase ?? 0) + 1;
  if (defender.zone === "base") attacker.attackedBaseThisPhase = defender.controller;
  state.combat = { attackerId, defenderId, modifier: options };
  attacker.exhausted = true;
  enqueue(
    state,
    { type: "trigger", playerId, event: { type: "attack", attackerId, defenderId } },
    {
      type: "trigger",
      playerId: defender.controller,
      event: { type: "attacked", attackerId, defenderId },
    },
    { type: "combatDamage", playerId },
  );
  return { success: true };
}

type Substitute = Extract<SwuEffect, { type: "substituteAttacker" }>;
function offerSubstitution(
  state: MatchState,
  playerId: PlayerId,
  attacker: RuntimeCard,
  defender: RuntimeCard,
) {
  const combat = state.combat;
  if (
    !combat ||
    combat.substitutionOffered ||
    attacker.controller !== playerId ||
    defender.zone !== "base" ||
    attacker.zone !== "groundArena" ||
    getDefinition(state, attacker.instanceId).cardType === "leader" ||
    !isUnitInPlay(state, attacker) ||
    attacker.noCombatDamage ||
    attacker.preventCombat ||
    defender.preventCombat ||
    effectivePower(state, attacker) <= 0
  )
    return false;
  const options: SwuChoice[] = [];
  for (const card of Object.values(state.cards)) {
    if (card.zone !== "hand" || card.controller !== playerId) continue;
    const def = getDefinition(state, card.instanceId);
    const substitute = def.abilities
      ?.flatMap((a) => (a.kind === "replacement" ? (a.effects ?? []) : []))
      .find((e) => e.type === "substituteAttacker");
    if (!substitute) continue;
    const cost = substitute.amount + aspectPenalty(state, card, substitute.aspects);
    if (cost > state.players[playerId].readyResources) continue;
    options.push({
      id: card.instanceId,
      label: "Reveal " + def.title + " and pay " + cost,
      effects: [{ ...substitute, fromHand: card.instanceId }],
    });
  }
  if (!options.length) return false;
  combat.substitutionOffered = true;
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    playerId,
    sourceId: attacker.instanceId,
    prompt: "Replace the attacker?",
    options: [{ id: "decline", label: "Keep the attacker" }, ...options],
  });
  enqueue(state, { type: "combatDamage", playerId });
  return true;
}
export function substituteAttacker(state: MatchState, playerId: PlayerId, effect: Substitute) {
  if (!state.combat || !effect.fromHand) return;
  const attacker = state.cards[state.combat.attackerId],
    card = state.cards[effect.fromHand];
  if (!attacker || !card || card.zone !== "hand" || card.controller !== playerId) return;
  const cost = effect.amount + aspectPenalty(state, card, effect.aspects);
  if (!spendResources(state, playerId, cost)) return;
  moveCardToZone(state, attacker.instanceId, "hand");
  moveCardToZone(state, card.instanceId, "groundArena");
  card.exhausted = true;
  card.putIntoPlayThisPhase = true;
  card.attackedBaseThisPhase = state.cards[state.combat.defenderId].controller;
  state.combat = {
    attackerId: card.instanceId,
    defenderId: state.combat.defenderId,
    replacementId: card.instanceId,
    substitutionOffered: true,
  };
  logMove(state, {
    type: "effect.reveal",
    playerId,
    message:
      "Revealed " +
      getDefinition(state, card.instanceId).title +
      " and paid " +
      cost +
      " to replace the attacker.",
    public: true,
  });
}
export function finishAttack(state: MatchState, playerId: PlayerId) {
  if (!state.combat) throw new Error("Missing attack before combat damage");
  const { attackerId, defenderId } = state.combat;
  const attacker = state.cards[attackerId],
    defender = state.cards[defenderId];
  if (offerSubstitution(state, playerId, attacker, defender)) return;
  const combatPower = (unit: RuntimeCard) =>
    unit.noCombatDamage ? 0 : effectivePower(state, unit);
  // CR 6.3.4-5. Take both snapshots before assigning simultaneous damage.
  // A second strike recalculates power only if that unit survived the first.
  if (isUnitInPlay(state, attacker) && !attacker.preventCombat && !defender.preventCombat) {
    if (defender.zone === "base") {
      dealCombatDamage(state, attacker, defender, combatPower(attacker));
    } else {
      const opposingBase = baseFor(state, defender.controller);
      const overwhelm = effectiveKeywords(state, attacker).includes("overwhelm");
      if (!isUnitInPlay(state, defender)) {
        if (overwhelm && opposingBase)
          dealCombatDamage(state, attacker, opposingBase, combatPower(attacker));
      } else {
        const order = (unit: RuntimeCard) =>
          Number(
            (attacker === unit && state.combat?.modifier?.strikeFirst) ||
              dealsCombatDamageFirst(state, unit),
          ) - Number(unitRuleActive(state, unit, "combatDamageLast"));
        const first = order(attacker) - order(defender);
        const strike = (unit: RuntimeCard, target: RuntimeCard, amount: number) => {
          const remaining = Math.max(0, effectiveHp(state, target) - target.damage);
          const isOverwhelming = unit === attacker && overwhelm && amount > remaining;
          const dealt = dealCombatDamage(state, unit, target, isOverwhelming ? remaining : amount);
          if (dealt > 0 && unit === attacker && state.combat) state.combat.damagedDefender = true;
          if (isOverwhelming && opposingBase && dealt >= remaining)
            dealCombatDamage(state, unit, opposingBase, amount - remaining);
        };
        if (first === 0) {
          const counter = combatPower(defender);
          strike(attacker, defender, combatPower(attacker));
          strike(defender, attacker, counter);
        } else {
          const faster = first > 0 ? attacker : defender;
          const slower = first > 0 ? defender : attacker;
          strike(faster, slower, combatPower(faster));
          if (slower.damage < effectiveHp(state, slower))
            strike(slower, faster, combatPower(slower));
        }
      }
    }
  }

  const combat = state.combat;
  // A combat-only HP modifier can make damage lethal. Capture those
  // defeats and any granted abilities before the attack effects expire.
  defeatLethalUnits(state, playerId);
  delete state.combat;
  for (const card of Object.values(state.cards)) {
    delete card.attackPower;
    delete card.attackKeywords;
  }
  for (const participant of [attacker, defender]) {
    for (const id of participant.upgrades) {
      if (getDefinition(state, id).canonicalId === "advantage")
        moveCardToZone(state, id, "outsideTheGame");
    }
  }
  defeatLethalUnits(state, playerId);
  if (combat.replacementId)
    enqueue(state, {
      type: "trigger",
      playerId,
      event: { type: "created", sourceId: combat.replacementId },
    });
  enqueue(state, {
    type: "trigger",
    playerId,
    event: {
      type: "attackEnds",
      support: combat.modifier?.support,
      damagedDefender: combat.damagedDefender,
      attackerId,
      defenderId,
      defenderDefeated:
        !!combat.defenderDefeated || !!defender.defeatedThisPhase || defender.zone === "leader",
    },
  });
  logMove(state, { playerId, type: "move.attack", message: "Attack resolved.", public: true });
}
