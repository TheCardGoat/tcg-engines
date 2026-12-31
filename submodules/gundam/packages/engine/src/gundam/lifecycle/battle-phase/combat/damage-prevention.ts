import type {
  Card,
  CardEffect,
  CardType,
  DamageProtectionArea,
  EffectCondition,
  EffectDirective,
  TargetFilter,
  Zone,
} from "@tcg/gundam-types";
import { markOncePerTurnUse } from "../../../effects/once-per-turn.ts";
import type { GundamG } from "../../../types.ts";
import type { CardInstanceId } from "../../../../types/branded.ts";
import type { RuntimeCard } from "../../../../types/base-card.ts";
import type { FrameworkReadAPI, FrameworkWriteAPI } from "../../../../types/move-types.ts";
import { buildTargetResolutionContext } from "../../../rules/derived-state.ts";
import { evaluateCondition, evaluateTargetFilter } from "../../../../runtime/target-dsl.ts";

export function getAllBattleAreaRuntimeCards(
  g: GundamG,
  framework: FrameworkReadAPI,
): RuntimeCard[] {
  const cards: RuntimeCard[] = [];
  for (const playerId of Object.keys(g.players)) {
    const ids = framework.zones.getCards({ zone: "battleArea", playerId });
    for (const id of ids) {
      const card = framework.cards.get(id);
      if (card) cards.push(card);
    }
  }
  return cards;
}

function matchesIncomingUnit(
  unitFilter: TargetFilter,
  targetCardId: string,
  sourceCardId: string,
  g: GundamG,
  framework: FrameworkReadAPI,
): boolean {
  const owner = framework.cards.getOwner(targetCardId);
  if (!owner) return false;
  const ctx = buildTargetResolutionContext(g, owner, framework, { sourceCardId: targetCardId });
  return evaluateTargetFilter(unitFilter, getAllBattleAreaRuntimeCards(g, framework), ctx).includes(
    sourceCardId as CardInstanceId,
  );
}

/**
 * Check if a prevent-damage continuous effect blocks damage from the
 * given source. Accepts a `damageType` context ("battle" or "effect")
 * so effects gated on damage kind are respected.
 *
 * `sourceCardType` on the effect filters by the source card's card type
 * (e.g. "command" for "can't receive effect damage from enemy Commands").
 */
export function hasDamagePreventionFor(
  targetCardId: string,
  attackerCardId: string,
  g: GundamG,
  framework: FrameworkReadAPI,
  damageType: "battle" | "effect" = "battle",
  damageAmount?: number,
): boolean {
  // 1. Check explicit ContinuousEffectEntry records (pushed by executor).
  for (const effect of g.continuousEffects) {
    if (effect.targetId !== targetCardId) continue;
    const p = effect.payload;
    if (p.kind !== "prevent-damage") continue;

    // Damage-type gate: if the effect specifies a damageType, it only
    // prevents that kind.
    if (p.damageType && p.damageType !== damageType) continue;
    if (
      p.maxDamageAmount !== undefined &&
      (damageAmount === undefined || damageAmount > p.maxDamageAmount)
    ) {
      continue;
    }

    if (p.source === "enemy") {
      const targetOwnerId = framework.cards.getOwner(targetCardId) as string | undefined;
      const sourceOwnerId = framework.cards.getOwner(attackerCardId) as string | undefined;
      if (!targetOwnerId || !sourceOwnerId || targetOwnerId === sourceOwnerId) continue;
    }

    // Source card-type gate: if the effect specifies a sourceCardType,
    // the source must match.
    if (p.sourceCardType) {
      const sourceDef = framework.cards.getDefinition(attackerCardId) as Card | undefined;
      if (!sourceDef || sourceDef.type !== (p.sourceCardType as CardType)) continue;
    }

    if (
      !p.unitFilter ||
      matchesIncomingUnit(p.unitFilter, targetCardId, attackerCardId, g, framework)
    )
      return true;
  }

  // 2. Inline evaluation of `type: "constant"` preventDamage effects on
  //    cards in play — mirrors the approach in getEffectiveStats for
  //    statModifier / grantKeyword. This covers cards like Forbidden
  //    Gundam whose preventDamage is a constant effect that re-evaluates
  //    its conditions each time damage would be applied.
  if (
    inlineConstantPreventDamage(
      targetCardId,
      attackerCardId,
      g,
      { phase: "check", framework },
      damageType,
      damageAmount,
    )
  ) {
    return true;
  }

  return false;
}

export function applyDamageReduction(
  targetCardId: string,
  sourceCardId: string,
  amount: number,
  g: GundamG,
  framework: FrameworkWriteAPI,
  damageType: "battle" | "effect",
): number {
  let remaining = amount;
  const targetOwnerId = framework.cards.getOwner(targetCardId) as string | undefined;
  const sourceOwnerId = framework.cards.getOwner(sourceCardId) as string | undefined;
  const consumedIds: string[] = [];

  for (const effect of g.continuousEffects) {
    if (remaining <= 0) break;
    const p = effect.payload;
    if (p.kind === "zone-damage-reduction") {
      if (effect.targetId !== targetOwnerId || damageType !== p.damageType) continue;
      if (p.source === "enemy" && (!sourceOwnerId || sourceOwnerId === targetOwnerId)) continue;
      const zone = framework.cards.getZone(targetCardId)?.split(":")[0];
      if (zone && protectedAreaContainsZone(p.protectedArea, zone))
        remaining = Math.max(0, remaining - p.amount);
      continue;
    }
    if (effect.targetId !== targetCardId || p.kind !== "damage-reduction") continue;
    if (p.damageType && p.damageType !== damageType) continue;
    if (
      p.source === "enemy" &&
      (!targetOwnerId || !sourceOwnerId || targetOwnerId === sourceOwnerId)
    ) {
      continue;
    }

    if (p.sourceCardType) {
      const sourceDef = framework.cards.getDefinition(sourceCardId) as Card | undefined;
      if (!sourceDef || sourceDef.type !== (p.sourceCardType as CardType)) continue;
    }

    if (
      p.unitFilter &&
      !matchesIncomingUnit(p.unitFilter, targetCardId, sourceCardId, g, framework)
    )
      continue;

    remaining = Math.max(0, remaining - p.amount);
    if (p.consuming !== false) consumedIds.push(effect.id);
  }

  if (consumedIds.length > 0) {
    const consumed = new Set(consumedIds);
    g.continuousEffects = g.continuousEffects.filter((effect) => !consumed.has(effect.id));
  }

  if (remaining <= 0) return 0;
  // A face-down Shield can be protected by its area, never by its hidden text.
  if (framework.cards.getZone(targetCardId)?.split(":")[0] === "shieldArea") return remaining;
  // Attack preview and strike ordering are read-only. Spend a once-per-turn
  // prevention only as a positive amount would reach the actual recipient.
  if (
    inlineConstantPreventDamage(
      targetCardId,
      sourceCardId,
      g,
      { phase: "apply", framework },
      damageType,
      remaining,
    )
  )
    return 0;
  return Math.max(
    0,
    remaining - inlineConstantDamageReduction(targetCardId, sourceCardId, g, framework, damageType),
  );
}

function getAllBattleAreaAndBaseRuntimeCards(
  g: GundamG,
  framework: FrameworkReadAPI,
): RuntimeCard[] {
  const cards: RuntimeCard[] = [];
  for (const playerId of Object.keys(g.players)) {
    for (const zone of ["battleArea", "baseSection"] as const) {
      const ids = framework.zones.getCards({ zone, playerId });
      for (const id of ids) {
        const card = framework.cards.get(id);
        if (card) cards.push(card);
      }
    }
  }
  return cards;
}

/**
 * Q503–504. Apply each active modifier once per recipient, before prevention.
 * Use the real damage source (including Commands) and the target after any
 * battle damage transfer. No AP or other printed stat changes.
 */
export function increasedDamageAmount(
  amount: number,
  sourceId: string,
  targetId: string,
  g: GundamG,
  framework: FrameworkReadAPI,
): number {
  if (amount <= 0) return 0;
  const source = framework.cards.get(sourceId),
    target = framework.cards.get(targetId);
  if (!source || !target) return amount;
  let total = amount;
  for (const card of getAllBattleAreaAndBaseRuntimeCards(g, framework)) {
    for (const effect of card.definition.effects ?? []) {
      if (effect.type !== "constant") continue;
      for (const d of effect.directives) {
        if (!("action" in d) || d.action.action !== "increaseDamage") continue;
        const context = buildTargetResolutionContext(g, card.ownerId, framework, {
          sourceCardId: card.instanceId,
        });
        if (effect.activation.conditions?.some((c) => !evaluateCondition(c, context))) continue;
        if (
          evaluateTargetFilter(d.action.source, [source], context).length &&
          evaluateTargetFilter(d.action.target, [target], context).length
        )
          total += d.action.amount;
      }
    }
  }
  return total;
}

/**
 * Scan in-play cards' constant effects for `preventDamage` directives
 * whose conditions currently hold. This covers constant-type effects
 * that are NOT pre-pushed to `continuousEffects` (the executor only
 * pushes preventDamage entries for triggered/command effects; constant
 * effects are evaluated inline, mirroring `getEffectiveStats`).
 *
 * Looks at the target card itself and at its paired pilot (if any) —
 * a pilot's constant preventDamage effect applies to the paired unit
 * (rule 3-3-9-1).
 */
function inlineConstantPreventDamage(
  targetCardId: string,
  attackerCardId: string,
  g: GundamG,
  step:
    | { phase: "check"; framework: FrameworkReadAPI }
    | { phase: "apply"; framework: FrameworkWriteAPI },
  damageType: "battle" | "effect",
  damageAmount?: number,
): boolean {
  const { framework } = step;
  const targetOwnerId = (framework.cards.getOwner(targetCardId) ?? "") as string;
  const battleCards = getAllBattleAreaAndBaseRuntimeCards(g, framework);

  // Check all friendly sources, including attached Pilots and Units
  // protecting other cards (Acguy, Duo Maxwell). The source must retain
  // its own identity when checking "this Unit" and its Link conditions.
  for (const source of battleCards) {
    if (source.ownerId !== targetOwnerId) continue;
    const sourceId = source.instanceId;
    const def = source.definition as Card;
    if (
      !def.effects?.some(
        (effect) =>
          effect.type === "constant" &&
          effect.directives.some((d) => "action" in d && d.action.action === "preventDamage"),
      )
    )
      continue;

    const ctx = buildTargetResolutionContext(g, targetOwnerId, framework, {
      sourceCardId: sourceId,
    });

    for (const [effectIndex, effect] of (def.effects as CardEffect[]).entries()) {
      if (effect.type !== "constant") continue;
      const limited =
        effect.activation.restrictions?.some((r) => r.type === "oncePerTurn") ?? false;
      if (limited !== (step.phase === "apply")) continue;

      // Check activation conditions.
      if (effect.activation.conditions?.length) {
        const allMet = effect.activation.conditions.every((cond) =>
          evaluateCondition(cond as EffectCondition, ctx),
        );
        if (!allMet) continue;
      }

      for (const directive of effect.directives) {
        if (!("action" in directive)) continue;
        const action = (directive as EffectDirective).action;
        if (action.action !== "preventDamage") continue;

        // Damage-type gate.
        if (action.damageType && action.damageType !== damageType) continue;
        if (
          action.maxDamageAmount !== undefined &&
          (damageAmount === undefined || damageAmount > action.maxDamageAmount)
        ) {
          continue;
        }

        if (action.source === "enemy") {
          const sourceOwnerId = framework.cards.getOwner(attackerCardId) as string | undefined;
          if (!sourceOwnerId || sourceOwnerId === targetOwnerId) continue;
        }

        // Source card-type gate.
        if (action.sourceCardType) {
          const sourceDef = framework.cards.getDefinition(attackerCardId) as Card | undefined;
          if (!sourceDef || sourceDef.type !== (action.sourceCardType as CardType)) continue;
        }

        // Target filter: confirm the target card matches the action's
        // target filter (usually `{ owner: "self" }`).
        const matchedTargets = evaluateTargetFilter(action.target, battleCards, ctx);
        if (!matchedTargets.includes(targetCardId as CardInstanceId)) continue;

        // Unit filter: if present, the attacker must match.
        if (
          action.unitFilter &&
          !evaluateTargetFilter(action.unitFilter, battleCards, ctx).includes(
            attackerCardId as CardInstanceId,
          )
        )
          continue;
        if (
          step.phase === "check" ||
          markOncePerTurnUse(effect, sourceId, effectIndex, step.framework)
        )
          return true;
      }
    }
  }
  return false;
}

function inlineConstantDamageReduction(
  targetCardId: string,
  sourceCardId: string,
  g: GundamG,
  framework: FrameworkWriteAPI,
  damageType: "battle" | "effect",
): number {
  const targetOwnerId = (framework.cards.getOwner(targetCardId) ?? "") as string;
  const sourceOwnerId = framework.cards.getOwner(sourceCardId) as string | undefined;
  const battleCards = getAllBattleAreaAndBaseRuntimeCards(g, framework);
  const sourceIds = [targetCardId];
  const pilotId = g.pilotAssignments[targetCardId];
  if (pilotId) sourceIds.push(pilotId);
  // A constant effect on any friendly Unit or Pilot may protect another
  // friendly Unit. This covers effects such as "one of your ... Unit tokens
  // receives ... damage" rather than only self-targeting protections.
  for (const cardId of framework.zones.getCards({ zone: "battleArea", playerId: targetOwnerId })) {
    if (!sourceIds.includes(cardId)) sourceIds.push(cardId);
  }
  const bases = framework.zones.getCards({ zone: "baseSection", playerId: targetOwnerId });
  for (const baseId of bases) {
    if (!sourceIds.includes(baseId)) sourceIds.push(baseId);
  }

  let total = 0;
  for (const sourceId of sourceIds) {
    const def = framework.cards.getDefinition(sourceId) as Card | undefined;
    if (!def?.effects?.length) continue;

    const ctx = buildTargetResolutionContext(g, targetOwnerId, framework, {
      sourceCardId: sourceId,
    });

    for (const [effectIndex, effect] of (def.effects as CardEffect[]).entries()) {
      if (effect.type !== "constant") continue;

      if (effect.activation.conditions?.length) {
        const allMet = effect.activation.conditions.every((cond) =>
          evaluateCondition(cond as EffectCondition, ctx),
        );
        if (!allMet) continue;
      }

      for (const directive of effect.directives) {
        if (!("action" in directive)) continue;
        const action = (directive as EffectDirective).action;
        if (action.action !== "reduceNextDamage") continue;
        if (
          action.unitFilter &&
          !matchesIncomingUnit(action.unitFilter, targetCardId, sourceCardId, g, framework)
        )
          continue;
        if (action.damageType && action.damageType !== damageType) continue;
        if (action.source === "enemy" && (!sourceOwnerId || sourceOwnerId === targetOwnerId)) {
          continue;
        }

        const matchedTargets = evaluateTargetFilter(action.target, battleCards, ctx);
        if (!matchedTargets.includes(targetCardId as CardInstanceId)) continue;
        if (!markOncePerTurnUse(effect, sourceId, effectIndex, framework)) continue;
        total += action.amount;
      }
    }
  }

  return total;
}

export function hasZoneDamagePreventionFor(
  zone: Zone,
  defenderPlayerId: string,
  attackerCardId: string,
  g: GundamG,
  framework: FrameworkReadAPI,
  damageType: "battle" | "effect" = "battle",
): boolean {
  for (const effect of g.continuousEffects) {
    if (effect.targetId !== defenderPlayerId) continue;
    const p = effect.payload;
    if (p.kind !== "prevent-damage-to-zone") continue;
    if (p.damageType && p.damageType !== damageType) continue;
    if (!protectedAreaContainsZone(p.protectedArea, zone)) continue;
    const tgtCtx = buildTargetResolutionContext(g, defenderPlayerId, framework);
    const battleCards = getAllBattleAreaRuntimeCards(g, framework);
    const matches = evaluateTargetFilter(p.unitFilter, battleCards, tgtCtx);
    if (matches.includes(attackerCardId as CardInstanceId)) return true;
  }
  if (
    inlineConstantZoneDamagePrevention(
      zone,
      defenderPlayerId,
      attackerCardId,
      g,
      framework,
      damageType,
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Match one exact engine zone or the rules-level shield area. The latter
 * contains both the Shield and Base sections (rules 4-6-2/3), while a card
 * that prints only "Shields" uses the exact `shieldArea` engine zone.
 */
function protectedAreaContainsZone(
  protectedArea: DamageProtectionArea,
  damagedZone: string,
): boolean {
  if (protectedArea.kind === "zone") return protectedArea.zone === damagedZone;
  return damagedZone === "shieldArea" || damagedZone === "baseSection";
}

function inlineConstantZoneDamagePrevention(
  zone: Zone,
  defenderPlayerId: string,
  attackerCardId: string,
  g: GundamG,
  framework: FrameworkReadAPI,
  damageType: "battle" | "effect",
): boolean {
  const sourceIds = [
    ...framework.zones.getCards({ zone: "battleArea", playerId: defenderPlayerId }),
    ...framework.zones.getCards({ zone: "baseSection", playerId: defenderPlayerId }),
  ];
  const battleCards = getAllBattleAreaRuntimeCards(g, framework);

  for (const sourceId of sourceIds) {
    const def = framework.cards.getDefinition(sourceId) as Card | undefined;
    if (!def?.effects?.length) continue;

    const tgtCtx = buildTargetResolutionContext(g, defenderPlayerId, framework, {
      sourceCardId: sourceId,
    });

    for (const effect of def.effects as CardEffect[]) {
      if (effect.type !== "constant") continue;

      if (effect.activation.conditions?.length) {
        const allMet = effect.activation.conditions.every((cond) =>
          evaluateCondition(cond as EffectCondition, tgtCtx),
        );
        if (!allMet) continue;
      }

      for (const directive of effect.directives) {
        if (!("action" in directive)) continue;
        const action = (directive as EffectDirective).action;
        if (action.action !== "preventDamageToZone") continue;
        if (action.damageType && action.damageType !== damageType) continue;
        if (!protectedAreaContainsZone(action.protectedArea, zone)) continue;

        const matches = evaluateTargetFilter(action.unitFilter, battleCards, tgtCtx);
        if (matches.includes(attackerCardId as CardInstanceId)) return true;
      }
    }
  }

  return false;
}
