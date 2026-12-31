import type { FabMatchState } from "../../state.ts";
import type { ProposedEvent } from "../../rules/events.ts";
import { executeFabEventTransaction } from "../../kernel/transaction/index.ts";
import { type FabEventTransactionOptions } from "../../kernel/process-runner/index.ts";
import { snapshotObject } from "../../rules/snapshots.ts";
import { buildFabRulesView } from "../../rules/state-rules-view.ts";
import { snapshotDeclaredAttackTarget } from "../../rules/combat-target.ts";
import { fabAllDefenders, fabCombatDamageResolved } from "../../game/combat.ts";
import { exactAttackBinding } from "../../rules/exact-attack.ts";

export type FabCombatDamageResult =
  | { readonly accepted: true; readonly state: FabMatchState }
  | {
      readonly accepted: false;
      readonly state: FabMatchState;
      readonly error: string;
      readonly errorCode: string;
    };

/** Resolves one combat damage step through canonical events. */
export function resolveFabCombatDamage(
  current: FabMatchState,
  options: FabEventTransactionOptions,
): FabCombatDamageResult {
  const link = current.combat?.activeLink;
  if (!link)
    return {
      accepted: false,
      state: current,
      error: "There is no active combat link.",
      errorCode: "no_combat",
    };
  if (fabCombatDamageResolved(link)) {
    return {
      accepted: false,
      state: current,
      error: "Combat damage is already resolved.",
      errorCode: "damage_already_resolved",
    };
  }
  const attack = snapshotObject(
    current,
    link.activeAttack.sourceObjectId,
    link.attackingPlayerId,
    "combatChain",
  );
  const attackBinding = exactAttackBinding(link.activeAttack, attack);
  const view = buildFabRulesView(current);
  const combat = view.combat();
  if (!combat)
    return {
      accepted: false,
      state: current,
      error: "The active combat link is not evaluable.",
      errorCode: "combat_not_evaluable",
    };
  // CR 7.5.2b-c. The attacker orders the targets. Only the attacked
  // hero may receive defenders in the two-player format (CR 7.3.2a).
  const attackPower = Math.max(0, combat.attackPower);
  const outcomes = [link.attackTargetRef, ...(link.additionalAttackTargetRefs ?? [])].map(
    (target) => {
      const recipient = snapshotDeclaredAttackTarget(current, target);
      const totalDefense = target.kind === "hero" ? Math.max(0, combat.defense) : 0;
      return {
        target,
        recipient,
        totalDefense,
        damage: recipient ? Math.max(0, attackPower - totalDefense) : 0,
      };
    },
  );
  const primary = outcomes[0]!;

  const defendedBy = [...fabAllDefenders(link)];
  const defenders = defendedBy.map((instanceId) => {
    const object = snapshotObject(current, instanceId, link.defendingPlayerId, "combatChain");
    return {
      object,
      defense:
        object.visibility === "public"
          ? Math.max(0, view.object(object.ref)?.current.numeric.defense ?? 0)
          : 0,
    };
  });
  for (const wager of link.wagers) {
    if (wager.prize?.kind === "create-token") {
      for (const canonicalId of wager.prize.canonicalIds) {
        if (!current.cardDefinitions[canonicalId]) {
          return {
            accepted: false,
            state: current,
            error: `Wager prize ${canonicalId} is absent from the immutable match program.`,
            errorCode: "match_program_missing_definition",
          };
        }
      }
    }
  }
  const result = executeFabEventTransaction(
    current,
    (processId) => {
      const base = {
        processId,
        cause: {
          kind: "rule" as const,
          rule: "combat-damage",
          controllerId: link.attackingPlayerId,
        },
        controllerId: link.attackingPlayerId,
        source: attack,
        bindings: { attack: attackBinding },
      };
      const events: ProposedEvent[] = [];
      for (const { recipient: target, damage } of outcomes) {
        if (!target || !damage) continue;
        events.push({
          ...base,
          name: "deal-damage",
          affected: "instanceId" in target ? [target] : [],
          data: { source: attack, target, amount: damage, damageType: "physical" },
        });
      }
      events.push({
        ...base,
        name: "resolve-combat-damage",
        affected: [attack],
        data: {
          attack,
          target: primary.target,
          attackingPlayerId: link.attackingPlayerId,
          defendingPlayerId: link.defendingPlayerId,
          attackPower,
          totalDefense: Math.max(0, combat.defense),
          damage: primary.damage,
          outcomes: outcomes.map(({ target, totalDefense, damage }) => ({
            target,
            totalDefense,
            damage,
          })),
          defendedBy,
          defenders,
        },
      });
      // The transaction kernel reconciles each hit against the damage
      // committed for its exact recipient after replacement and prevention.
      for (const { recipient: target, damage } of outcomes) {
        if (!target || !damage) continue;
        const targetWasMarked =
          "playerId" in target && current.players[target.playerId]?.marked === true;
        events.push({
          ...base,
          name: "hit",
          affected: [attack],
          data: {
            actorId: link.attackingPlayerId,
            object: attack,
            target,
            damage,
            attackingPlayerId: link.attackingPlayerId,
            defendingPlayerId: link.defendingPlayerId,
            ...(targetWasMarked ? { targetWasMarked } : {}),
          },
        });
      }
      // CR 8.5.46 (2026-10-30): settle wagers during damage so win
      // triggers, including a cheer, can resolve before link resolution.
      // Loss is proposed first for outcome replacements (CR 6.5).
      for (const wager of link.wagers) {
        const winnerId = outcomes.some((outcome) => outcome.damage > 0)
          ? link.attackingPlayerId
          : link.defendingPlayerId;
        const loserId =
          winnerId === link.attackingPlayerId ? link.defendingPlayerId : link.attackingPlayerId;
        events.push({
          ...base,
          name: "wager-loss",
          controllerId: loserId,
          affected: [attack],
          bindings: {
            attack: attackBinding,
            wagerId: wager.wagerId,
            winner: winnerId,
            loser: loserId,
          },
          data: {
            wagerId: wager.wagerId,
            attack,
            attackingPlayerId: wager.attackingPlayerId,
            defendingPlayerId: wager.defendingPlayerId,
            winnerId,
            loserId,
            prize: wager.prize,
          },
        });
      }
      return events;
    },
    options,
  );
  return { accepted: true, state: result.state };
}
