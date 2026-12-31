import type { GundamG } from "../../../types.ts";
import { getEffectiveStats, hasKeyword } from "../../../rules/derived-state.ts";
import { resolveUnitBattleDamage } from "./resolve-unit.ts";
import { destroyBaseInBattle } from "./destroy-base.ts";
import { emitGundamEvent } from "../../../events.ts";
import { logShieldRemoved } from "../../../logging.ts";
import { enqueueOwnCardTriggers } from "../../../effects/pending-effects.ts";
import type { BattleEffCtx } from "./types.ts";
import { hasZoneDamagePreventionFor } from "./damage-prevention.ts";
import { applyBattleDamage } from "./apply-damage.ts";
import { enqueueShieldAreaCardDestroyedByUnitDamageTrigger } from "./shield-area-destroy-event.ts";
import { enqueueEnemyCardDestroyedByBattleTrigger } from "./unit-destroy-event.ts";

export function resolveDirectBattle(
  g: GundamG,
  attackerId: string,
  attackerPlayerId: string,
  target: string,
  ctx: BattleEffCtx,
): void {
  if (target === "direct") {
    const attackerStats = getEffectiveStats(attackerId, g, ctx.framework.cards, ctx.framework);
    const defenderPlayerId = Object.keys(g.players).find((id) => id !== attackerPlayerId);
    if (defenderPlayerId) {
      emitGundamEvent(ctx.framework.events, {
        kind: "DIRECT_ATTACK",
        payload: { attackerId, attackerPlayerId },
      });

      // Rules 5-5-5 and 8-5-2: a successful direct attack only affects a
      // Base, Shield, or player when it deals positive battle damage.
      if (attackerStats.ap <= 0) return;

      const baseCards = ctx.framework.zones.getCards({
        zone: "baseSection",
        playerId: defenderPlayerId,
      });

      if (baseCards.length > 0) {
        const baseId = baseCards[0]!;

        // Rule 5-5-5: 0 AP deals no damage — no counter, no event, no destroy check.
        if (!applyBattleDamage(g, ctx.framework, baseId, attackerStats.ap, attackerId, "direct")) {
          return;
        }

        const baseStats = getEffectiveStats(baseId, g, ctx.framework.cards, ctx.framework);
        if (g.damage[baseId]! >= baseStats.hp) {
          destroyBaseInBattle(g, baseId, defenderPlayerId, attackerId, attackerPlayerId, ctx);
        }
      } else {
        const shieldsBefore = ctx.framework.zones.getCards({
          zone: "shieldArea",
          playerId: defenderPlayerId,
        });

        // Rule 8-5-2-2: no base, no shields → defending player loses.
        // Suppression does NOT trigger this on the second iteration of a
        // 1-shield defender (rule 13-1-7-3); the check must reflect the
        // state BEFORE any removal, not mid-loop.
        if (shieldsBefore.length === 0) {
          ctx.framework.events.endGame({
            winner: attackerPlayerId,
            reason: `${defenderPlayerId} has no shields remaining`,
          });
          return;
        }

        if (
          hasZoneDamagePreventionFor("shieldArea", defenderPlayerId, attackerId, g, ctx.framework)
        ) {
          return;
        }

        // Rule 13-1-7-1..3: Suppression attempts to damage the first two
        // shields. If only one exists, only that one is affected.
        const requested = hasKeyword(
          attackerId,
          "Suppression",
          g,
          ctx.framework.cards,
          ctx.framework,
        )
          ? 2
          : 1;
        const toRemove = shieldsBefore.slice(0, Math.min(requested, shieldsBefore.length));

        // Rule 13-1-7-4: shields destroyed by Suppression are revealed
        // simultaneously. Move them together first, then enqueue every
        // Burst trigger onto g.pendingEffects so the drain resolves them
        // in tier-0 order. Defender-chosen Burst ordering (within-tier
        // player choice) is still deferred to PR F.
        const simultaneousGroupId = `direct-battle:${attackerId}:${toRemove.join("|")}`;
        for (const shieldId of toRemove) {
          ctx.framework.zones.moveCard(shieldId, { zone: "trash", playerId: defenderPlayerId });
          enqueueShieldAreaCardDestroyedByUnitDamageTrigger(
            g,
            attackerId,
            shieldId,
            attackerPlayerId,
            defenderPlayerId,
            ctx.framework,
            { damageType: "battle", simultaneousGroupId },
          );
          enqueueEnemyCardDestroyedByBattleTrigger(g, attackerId, shieldId, attackerPlayerId, ctx);
          emitGundamEvent(ctx.framework.events, {
            kind: "SHIELD_REMOVED",
            payload: { cardId: shieldId, playerId: defenderPlayerId },
          });
          logShieldRemoved(ctx.framework, {
            cardId: shieldId,
            playerId: defenderPlayerId,
            sourceCardId: attackerId,
          });
        }

        for (const shieldId of toRemove) {
          enqueueOwnCardTriggers(
            g,
            {
              type: "shieldDestroyed",
              cardId: shieldId,
              playerId: defenderPlayerId,
              destroyedBy: attackerPlayerId,
            },
            shieldId,
            defenderPlayerId,
            ctx.framework,
          );
        }
      }
    }
  } else {
    const defenderOwnerId = ctx.framework.cards.getOwner(target) as string | undefined;
    if (!defenderOwnerId) return;

    resolveUnitBattleDamage(g, attackerId, attackerPlayerId, target, defenderOwnerId, ctx);
  }
}
