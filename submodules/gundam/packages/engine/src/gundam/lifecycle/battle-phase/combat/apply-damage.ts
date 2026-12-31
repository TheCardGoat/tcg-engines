import type { Card } from "@tcg/gundam-types";
import type { GundamG } from "../../../types.ts";
import type { FrameworkWriteAPI } from "../../../../types/move-types.ts";
import { emitGundamEvent } from "../../../events.ts";
import { logCombatDamage } from "../../../logging.ts";
import {
  enqueueObserverTriggers,
  enqueueOwnCardTriggers,
} from "../../../effects/pending-effects.ts";
import {
  applyDamageReduction,
  hasDamagePreventionFor,
  increasedDamageAmount,
  hasZoneDamagePreventionFor,
} from "./damage-prevention.ts";

/**
 * Apply battle damage to a card. Centralizes the rule-5-5-5 guard so
 * zero damage is never written, never emits DAMAGE_DEALT, and never logs.
 *
 * Return the actual recipient after substitutions. Destruction, Breach,
 * and triggers must all use that same card, including a redirected Base.
 */
export function applyBattleDamage(
  g: GundamG,
  framework: FrameworkWriteAPI,
  cardId: string,
  amount: number,
  sourceCardId: string,
  attackKind: "direct" | "fight" = "fight",
): string | undefined {
  if (amount <= 0) return undefined;
  cardId = resolveBattleDamageRecipient(g, framework, cardId);
  amount = increasedDamageAmount(amount, sourceCardId, cardId, g, framework);
  const ownerId = framework.cards.getOwner(cardId);
  if (
    ownerId &&
    framework.cards.getDefinition(cardId)?.type === "base" &&
    hasZoneDamagePreventionFor("baseSection", ownerId, sourceCardId, g, framework)
  )
    return undefined;
  if (hasDamagePreventionFor(cardId, sourceCardId, g, framework, "battle", amount))
    return undefined;
  amount = applyDamageReduction(cardId, sourceCardId, amount, g, framework, "battle");
  if (amount <= 0) return undefined;
  g.damage[cardId] = (g.damage[cardId] ?? 0) + amount;
  emitGundamEvent(framework.events, {
    kind: "DAMAGE_DEALT",
    payload: { cardId, amount, sourceCardId },
  });
  logCombatDamage(framework, { cardId, amount, sourceCardId, attackKind });

  const sourceOwnerId = framework.cards.getOwner(sourceCardId);
  const targetDef = framework.cards.getDefinition(cardId) as Card | undefined;
  const sourceDef = framework.cards.getDefinition(sourceCardId) as Card | undefined;
  if (ownerId) {
    const event = {
      type: "battleDamageReceived" as const,
      cardId,
      playerId: ownerId,
      ownerId,
      amount,
      sourceCardId,
      damagedBy: sourceOwnerId,
    };
    enqueueOwnCardTriggers(g, event, cardId, ownerId, framework);
    enqueueObserverTriggers(g, event, framework, cardId);
  }

  if (sourceOwnerId && targetDef?.type === "unit" && sourceDef?.type === "unit") {
    const event = {
      type: "battleDamageDealtToUnit" as const,
      cardId,
      ownerId: sourceOwnerId,
      playerId: sourceOwnerId,
      amount,
      sourceCardId,
      damagedPlayerId: ownerId,
    };
    enqueueOwnCardTriggers(g, event, sourceCardId, sourceOwnerId, framework);
    enqueueObserverTriggers(g, event, framework, sourceCardId);
  }

  return cardId;
}

/** Q493–494. Each replacement applies at most once to this damage event.
 * Visiting the same Unit again is legal (e.g. A → B → A).
 */
function resolveBattleDamageRecipient(
  g: GundamG,
  framework: FrameworkWriteAPI,
  cardId: string,
): string {
  const applied = new Set<string>();
  while (true) {
    const next = g.continuousEffects.find((entry) => {
      if (
        entry.targetId !== cardId ||
        entry.payload.kind !== "battle-damage-redirect" ||
        applied.has(entry.id)
      )
        return false;
      const zone = framework.cards.getZone(entry.payload.redirectToId)?.split(":")[0];
      return zone === "battleArea" || zone === "baseSection";
    });
    if (next?.payload.kind !== "battle-damage-redirect") return cardId;
    applied.add(next.id);
    cardId = next.payload.redirectToId;
  }
}
