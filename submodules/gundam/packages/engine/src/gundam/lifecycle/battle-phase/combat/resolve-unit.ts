import type { GundamG } from "../../../types.ts";
import { getEffectiveStats, getKeywordValue, hasKeyword } from "../../../rules/derived-state.ts";
import { handleUnitDefeated } from "../../../effects/handlers/combat.ts";
import type { BattleEffCtx } from "./types.ts";
import { destroyBaseInBattle } from "./destroy-base.ts";
import { applyBattleDamage } from "./apply-damage.ts";
import { enqueueAttackerDestroyedDefenderTrigger } from "./unit-destroy-event.ts";

/**
 * A declared target and a Blocker use the same damage step (8-5-3).
 * Capture AP, First Strike and Breach before either Unit leaves play.
 * A redirected hit can destroy a different Unit or a Base, without
 * preventing the original combatant from striking back (Q493–494).
 */
export function resolveUnitBattleDamage(
  g: GundamG,
  attackerId: string,
  attackerPlayerId: string,
  defenderId: string,
  defenderPlayerId: string,
  ctx: BattleEffCtx,
): void {
  const { framework } = ctx;
  const { cards } = framework;
  const attack = {
    sourceCardId: attackerId,
    sourcePlayerId: attackerPlayerId,
    amount: getEffectiveStats(attackerId, g, cards, framework).ap,
    target: defenderId,
    firstStrike: hasKeyword(attackerId, "FirstStrike", g, cards, framework),
    battleDestroyBreachValue: getKeywordValue(attackerId, "Breach", g, cards, framework),
  };
  const counter = {
    sourceCardId: defenderId,
    sourcePlayerId: defenderPlayerId,
    amount: getEffectiveStats(defenderId, g, cards, framework).ap,
    target: attackerId,
    firstStrike: hasKeyword(defenderId, "FirstStrike", g, cards, framework),
    battleDestroyBreachValue: 0,
  };
  type Strike = typeof attack;

  function strike(hit: Strike): string | undefined {
    const recipient = applyBattleDamage(g, framework, hit.target, hit.amount, hit.sourceCardId);
    if (!recipient) return undefined;
    const hp = getEffectiveStats(recipient, g, cards, framework).hp;
    return (g.damage[recipient] ?? 0) >= hp ? recipient : undefined;
  }
  function destroy(hit: Strike, recipient: string, alreadyAnnounced = false) {
    if (cards.getDefinition(recipient)?.type === "base") {
      const owner = cards.getOwner(recipient);
      if (owner)
        destroyBaseInBattle(g, recipient, owner, hit.sourceCardId, hit.sourcePlayerId, ctx);
      return;
    }
    const pilot = g.pilotAssignments[recipient];
    handleUnitDefeated(recipient, {
      ...ctx,
      sourceCardId: hit.sourceCardId,
      sourcePlayerId: hit.sourcePlayerId,
      battleDestroyBreachValue: hit.battleDestroyBreachValue,
    });
    if (hit === attack && !alreadyAnnounced) {
      enqueueAttackerDestroyedDefenderTrigger(
        g,
        attackerId,
        recipient,
        attackerPlayerId,
        ctx,
        pilot,
      );
    }
  }
  if (attack.firstStrike !== counter.firstStrike) {
    const first = attack.firstStrike ? attack : counter,
      second = attack.firstStrike ? counter : attack;
    const firstKill = strike(first);
    if (firstKill) {
      destroy(first, firstKill);
      if (firstKill === second.sourceCardId) return;
    }
    const secondKill = strike(second);
    if (secondKill) destroy(second, secondKill);
    return;
  }

  // Simultaneous hits. Announce a kill by a dying attacker before the
  // destruction of either combatant removes Pair state (13-1-2-3).
  const attackKill = strike(attack);
  const counterKill = strike(counter);
  const announceBeforeCleanup =
    counterKill === attackerId &&
    attackKill !== undefined &&
    cards.getDefinition(attackKill)?.type === "unit";
  if (attackKill && announceBeforeCleanup) {
    enqueueAttackerDestroyedDefenderTrigger(g, attackerId, attackKill, attackerPlayerId, ctx);
  }
  if (counterKill) destroy(counter, counterKill);
  if (attackKill) destroy(attack, attackKill, announceBeforeCleanup);
}
