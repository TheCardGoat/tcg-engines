import type { CardEffect } from "@tcg/gundam-types";
import type { FrameworkWriteAPI } from "../../types/move-types.ts";
import type { GundamCardMeta } from "../types.ts";

/** Triggered and constant effects both use the absolute index on the printed card. */
export function markOncePerTurnUse(
  effect: CardEffect,
  sourceCardId: string,
  effectIndex: number,
  framework: FrameworkWriteAPI,
): boolean {
  const oncePerTurn = effect.activation.restrictions?.some((r) => r.type === "oncePerTurn");
  if (!oncePerTurn) return true;

  const meta = framework.cards.getMeta(sourceCardId) as GundamCardMeta | undefined;
  // Trigger and constant indices count all effects. Activated indices count only activated
  // effects, so the two counters must never share a numeric key.
  const uses = meta?.triggerUsesThisTurn ?? {};
  const key = String(effectIndex);
  if ((uses[key] ?? 0) >= 1) return false;

  framework.cards.patchMeta(sourceCardId, {
    triggerUsesThisTurn: { ...uses, [key]: (uses[key] ?? 0) + 1 },
  });
  return true;
}
