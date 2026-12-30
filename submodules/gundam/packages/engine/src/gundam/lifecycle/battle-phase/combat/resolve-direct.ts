import type { GundamG } from "../../../types.ts";
import {
  getEffectiveStats,
  getKeywordValue,
  hasKeyword,
  isDefeated,
} from "../../../rules/derived-state.ts";
import { emitGundamEvent } from "../../../events.ts";
import { logShieldRemoved, logUnitDefeated } from "../../../logging.ts";
import { handleUnitDefeated } from "../../../effects/handlers/combat.ts";
import { enqueueOwnCardTriggers } from "../../../effects/pending-effects.ts";
import type { BattleEffCtx } from "./types.ts";
import { hasDamagePreventionFor, hasZoneDamagePreventionFor } from "./damage-prevention.ts";
import { applyBattleDamage } from "./apply-damage.ts";
import { enqueueShieldAreaCardDestroyedByUnitDamageTrigger } from "./shield-area-destroy-event.ts";
import {
  enqueueAttackerDestroyedDefenderTrigger,
  enqueueEnemyCardDestroyedByBattleTrigger,
} from "./unit-destroy-event.ts";

export function resolveDirectBattle(
  g: GundamG,
  attackerId: string,
  attackerPlayerId: string,
  target: string,
  ctx: BattleEffCtx,
): void {
  const attackerStats = getEffectiveStats(attackerId, g, ctx.framework.cards, ctx.framework);

  if (target === "direct") {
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

        if (
          hasZoneDamagePreventionFor(
            "baseSection",
            defenderPlayerId,
            attackerId,
            g,
            ctx.framework,
          ) ||
          hasDamagePreventionFor(baseId, attackerId, g, ctx.framework, "battle")
        ) {
          return;
        }

        // Rule 5-5-5: 0 AP deals no damage — no counter, no event, no destroy check.
        if (!applyBattleDamage(g, ctx.framework, baseId, attackerStats.ap, attackerId, "direct")) {
          return;
        }

        const baseStats = getEffectiveStats(baseId, g, ctx.framework.cards, ctx.framework);
        if (g.damage[baseId]! >= baseStats.hp) {
          enqueueOwnCardTriggers(
            g,
            {
              type: "unitDestroyed",
              cardId: baseId,
              ownerId: defenderPlayerId,
              destroyedBy: attackerPlayerId,
            },
            baseId,
            defenderPlayerId,
            ctx.framework,
          );

          ctx.framework.zones.moveCard(baseId, { zone: "trash", playerId: defenderPlayerId });
          delete g.damage[baseId];
          delete g.exhausted[baseId];
          enqueueShieldAreaCardDestroyedByUnitDamageTrigger(
            g,
            attackerId,
            baseId,
            attackerPlayerId,
            defenderPlayerId,
            ctx.framework,
            { damageType: "battle" },
          );
          enqueueEnemyCardDestroyedByBattleTrigger(g, attackerId, baseId, attackerPlayerId, ctx);

          emitGundamEvent(ctx.framework.events, {
            kind: "UNIT_DEFEATED",
            payload: { cardId: baseId, ownerId: defenderPlayerId, defeatedBy: attackerPlayerId },
          });
          logUnitDefeated(ctx.framework, {
            cardId: baseId,
            ownerId: defenderPlayerId,
            defeatedBy: attackerPlayerId,
          });

          // Rule 5-17-2-5: a token (the EX Base) only reaches the trash
          // momentarily, then it is removed from the game.
          if (ctx.framework.cards.getMeta(baseId)?.isToken === true) {
            ctx.framework.zones.removeCard(baseId);
            ctx.framework.cards.deregisterDefinition(baseId);
          }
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

    const targetStats = getEffectiveStats(target, g, ctx.framework.cards, ctx.framework);
    const battleDestroyCtx = {
      ...ctx,
      battleDestroyBreachValue: getKeywordValue(
        attackerId,
        "Breach",
        g,
        ctx.framework.cards,
        ctx.framework,
      ),
    };

    if (hasDamagePreventionFor(target, attackerId, g, ctx.framework)) {
      if (!hasDamagePreventionFor(attackerId, target, g, ctx.framework)) {
        if (
          applyBattleDamage(g, ctx.framework, attackerId, targetStats.ap, target) &&
          isDefeated(attackerId, g, ctx.framework.cards)
        ) {
          const blockerCtx: BattleEffCtx = {
            ...ctx,
            sourcePlayerId: defenderOwnerId,
            sourceCardId: target,
          };
          handleUnitDefeated(attackerId, blockerCtx);
        }
      }
      return;
    }

    if (hasDamagePreventionFor(attackerId, target, g, ctx.framework)) {
      if (
        applyBattleDamage(g, ctx.framework, target, attackerStats.ap, attackerId) &&
        isDefeated(target, g, ctx.framework.cards)
      ) {
        const defeatedPairedPilotId = g.pilotAssignments[target];
        handleUnitDefeated(target, battleDestroyCtx);
        enqueueAttackerDestroyedDefenderTrigger(
          g,
          attackerId,
          target,
          attackerPlayerId,
          ctx,
          defeatedPairedPilotId,
        );
      }
      return;
    }

    // Rule 13-1-5-2: with no damage prevention on either side, <First Strike>
    // changes damage timing. The unit with First Strike deals damage first,
    // and if the opposing unit is destroyed, it deals no counter-damage.
    const attackerFirstStrike = hasKeyword(
      attackerId,
      "FirstStrike",
      g,
      ctx.framework.cards,
      ctx.framework,
    );
    const targetFirstStrike = hasKeyword(
      target,
      "FirstStrike",
      g,
      ctx.framework.cards,
      ctx.framework,
    );

    const targetDefeatCtx: BattleEffCtx = {
      ...ctx,
      sourcePlayerId: defenderOwnerId,
      sourceCardId: target,
    };

    if (attackerFirstStrike && !targetFirstStrike) {
      if (
        applyBattleDamage(g, ctx.framework, target, attackerStats.ap, attackerId) &&
        isDefeated(target, g, ctx.framework.cards)
      ) {
        const defeatedPairedPilotId = g.pilotAssignments[target];
        handleUnitDefeated(target, battleDestroyCtx);
        enqueueAttackerDestroyedDefenderTrigger(
          g,
          attackerId,
          target,
          attackerPlayerId,
          ctx,
          defeatedPairedPilotId,
        );
        return;
      }
      if (
        applyBattleDamage(g, ctx.framework, attackerId, targetStats.ap, target) &&
        isDefeated(attackerId, g, ctx.framework.cards)
      ) {
        handleUnitDefeated(attackerId, targetDefeatCtx);
      }
      return;
    }

    if (targetFirstStrike && !attackerFirstStrike) {
      if (
        applyBattleDamage(g, ctx.framework, attackerId, targetStats.ap, target) &&
        isDefeated(attackerId, g, ctx.framework.cards)
      ) {
        handleUnitDefeated(attackerId, targetDefeatCtx);
        return;
      }
      if (
        applyBattleDamage(g, ctx.framework, target, attackerStats.ap, attackerId) &&
        isDefeated(target, g, ctx.framework.cards)
      ) {
        const defeatedPairedPilotId = g.pilotAssignments[target];
        handleUnitDefeated(target, battleDestroyCtx);
        enqueueAttackerDestroyedDefenderTrigger(
          g,
          attackerId,
          target,
          attackerPlayerId,
          ctx,
          defeatedPairedPilotId,
        );
      }
      return;
    }

    // Default (both FS or neither FS): simultaneous mutual damage.
    applyBattleDamage(g, ctx.framework, target, attackerStats.ap, attackerId);
    applyBattleDamage(g, ctx.framework, attackerId, targetStats.ap, target);

    const attackerDefeated = isDefeated(attackerId, g, ctx.framework.cards);
    const targetDefeated = isDefeated(target, g, ctx.framework.cards);

    // Rule 13-1-2-3: destroying the defender still satisfies attacker-side
    // battle-destruction triggers when both Units are destroyed. Enqueue the
    // event before either card leaves play so linked Pilot conditions and
    // last-known paired state are still available.
    if (attackerDefeated && targetDefeated) {
      enqueueAttackerDestroyedDefenderTrigger(g, attackerId, target, attackerPlayerId, ctx);
    }

    if (attackerDefeated) {
      handleUnitDefeated(attackerId, targetDefeatCtx);
    }
    if (targetDefeated) {
      const defeatedPairedPilotId = g.pilotAssignments[target];
      handleUnitDefeated(target, battleDestroyCtx);
      if (!attackerDefeated) {
        enqueueAttackerDestroyedDefenderTrigger(
          g,
          attackerId,
          target,
          attackerPlayerId,
          ctx,
          defeatedPairedPilotId,
        );
      }
    }
  }
}
