import type { GundamG } from "../../../types.ts";
import { emitGundamEvent } from "../../../events.ts";
import { logUnitDefeated } from "../../../logging.ts";
import { cleanupCardOnLeave } from "../../../effects/handlers/combat.ts";
import { enqueueOwnCardTriggers } from "../../../effects/pending-effects.ts";
import type { BattleEffCtx } from "./types.ts";
import { enqueueShieldAreaCardDestroyedByUnitDamageTrigger } from "./shield-area-destroy-event.ts";
import { enqueueEnemyCardDestroyedByBattleTrigger } from "./unit-destroy-event.ts";

/** Direct attacks and redirected battle damage destroy a Base the same way. */
export function destroyBaseInBattle(
  g: GundamG,
  baseId: string,
  defenderPlayerId: string,
  attackerId: string,
  attackerPlayerId: string,
  ctx: BattleEffCtx,
): void {
  enqueueOwnCardTriggers(
    g,
    {
      type: "unitDestroyed",
      cardId: baseId,
      ownerId: defenderPlayerId,
      destroyedBy: attackerPlayerId,
      damageType: "battle",
    },
    baseId,
    defenderPlayerId,
    ctx.framework,
  );

  ctx.framework.zones.moveCard(baseId, { zone: "trash", playerId: defenderPlayerId });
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
  // 5-17-2-5. A Base token reaches trash for destruction triggers,
  // then leaves the game just as it does for effect damage.
  cleanupCardOnLeave(baseId, ctx);

  emitGundamEvent(ctx.framework.events, {
    kind: "UNIT_DEFEATED",
    payload: { cardId: baseId, ownerId: defenderPlayerId, defeatedBy: attackerPlayerId },
  });
  logUnitDefeated(ctx.framework, {
    cardId: baseId,
    ownerId: defenderPlayerId,
    defeatedBy: attackerPlayerId,
  });
}
