import type { FabCardFilter, FabEffect, FleshAndBloodAbility } from "@tcg/flesh-and-blood-types";
import { fabAllDefenders } from "../game/combat.ts";
import { banishedObjectForRules } from "./banish-observation.ts";
import type { FabMatchState } from "../state.ts";
import type { FabRulesSnapshot } from "../kernel/transaction-kernel.ts";
import type {
  CommittedEvent,
  FabEventBindings,
  FabObjectSnapshot,
  ProposedEvent,
} from "./events.ts";
import { snapshotObject } from "./snapshots.ts";
import { findObjectZone, matchesFabSnapshotFilter } from "./state-rules-view.ts";

type FabContractTask = Extract<FabEffect, { type: "contract-task" }>;

function normalizeName(value: string | null | undefined): string {
  return (value ?? "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, "");
}

function isContractTask(effect: FabEffect | undefined): effect is FabContractTask {
  return effect?.type === "contract-task";
}

function contractTaskFromAbility(ability: FleshAndBloodAbility): FabContractTask | null {
  if (ability.kind === "resolution" && isContractTask(ability.effect)) return ability.effect;
  if (
    ability.kind === "static" &&
    ability.staticKind !== "triggered" &&
    isContractTask(ability.effect)
  ) {
    return ability.effect;
  }
  return null;
}

function filterWithoutMarked(filter: FabCardFilter): FabCardFilter {
  if (filter.hasStatus !== "marked") return filter;
  const { hasStatus: _marked, ...rest } = filter;
  return rest;
}

function heroSnapshot(state: FabRulesSnapshot, playerId: string): FabObjectSnapshot | null {
  const heroId = state.players[playerId]?.heroCardId;
  if (!heroId) return null;
  const location = findObjectZone(state, heroId);
  return snapshotObject(
    state,
    heroId,
    location?.playerId ?? playerId,
    location?.zone ?? "heroZone",
  );
}

export function satisfiesContractHero(
  state: FabRulesSnapshot,
  controllerId: string,
  task: FabContractTask,
): boolean {
  if (!task.requiredHero) return true;
  const hero = heroSnapshot(state, controllerId);
  return !!hero && matchesFabSnapshotFilter(state, hero, task.requiredHero, {}, controllerId);
}

function hitTargetSnapshot(
  state: FabMatchState,
  event: CommittedEvent<"hit">,
): FabObjectSnapshot | null {
  const target = event.data.target;
  if ("kind" in target && target.kind === "hero") {
    return heroSnapshot(state, target.playerId);
  }
  return "current" in target ? target : null;
}

function opponentOwned(snapshot: FabObjectSnapshot, controllerId: string): boolean {
  return snapshot.ownerId !== controllerId;
}

/**
 * A card named by another resolving layer must not replace the contract's
 * choice (including a second name on the same link).
 */
function banishBindings(
  source: FabObjectSnapshot,
  event: CommittedEvent,
  filter: FabCardFilter,
): FabEventBindings | null {
  if (filter.hasStatus !== "named-card") return event.bindings;
  const marker = source.markers.find(
    (entry) => entry.kind === "status" && entry.value.startsWith("named-card:"),
  );
  if (!marker || marker.kind !== "status") return null;
  const named = marker.value.slice("named-card:".length);
  return { ...event.bindings, "named-card": named, namedCard: named };
}

function banishCompletesTask(
  state: FabMatchState,
  source: FabObjectSnapshot,
  event: CommittedEvent,
  controllerId: string,
  filter: FabCardFilter,
): boolean {
  if (event.name !== "banish") return false;
  if ((event.actorId ?? event.controllerId) !== controllerId) return false;
  const object = banishedObjectForRules(event.data);
  if (!opponentOwned(object, controllerId)) return false;
  const bindings = banishBindings(source, event, filter);
  if (!bindings) return false;
  return matchesFabSnapshotFilter(state, object, filter, bindings, controllerId);
}

function hitCompletesTask(
  state: FabMatchState,
  event: CommittedEvent,
  controllerId: string,
  filter: FabCardFilter,
): boolean {
  if (event.name !== "hit") return false;
  if (
    (event.actorId ?? event.controllerId) !== controllerId &&
    event.data.actorId !== controllerId
  ) {
    return false;
  }
  if (filter.hasStatus === "marked" && event.data.targetWasMarked !== true) return false;
  const target = hitTargetSnapshot(state, event);
  if (!target || target.ownerId === controllerId) return false;
  const names = target.current.names.length > 0 ? target.current.names : target.base.names;
  if (filter.moniker) {
    const want = normalizeName(filter.moniker);
    if (!names.some((name) => normalizeName(name).includes(want))) return false;
  }
  return matchesFabSnapshotFilter(
    state,
    target,
    filterWithoutMarked(filter),
    event.bindings,
    controllerId,
  );
}

function eventCompletesTask(
  state: FabMatchState,
  source: FabObjectSnapshot,
  event: CommittedEvent,
  controllerId: string,
  task: FabContractTask,
): boolean {
  if (event.name !== task.completeOn) return false;
  switch (event.name) {
    case "create":
      return (
        event.data.object.ownerId === controllerId &&
        event.data.playerId !== controllerId &&
        matchesFabSnapshotFilter(
          state,
          event.data.object,
          task.filter,
          event.bindings,
          controllerId,
        )
      );
    case "banish":
      return banishCompletesTask(state, source, event, controllerId, task.filter);
    case "hit":
      return hitCompletesTask(state, event, controllerId, task.filter);
    default:
      return false;
  }
}

/**
 * CR 8.5.39a-b. Each qualifying object completes each matching contract once.
 * Attacking cards and explicit "while defending" contracts stay active
 * while on the chain, including prior links (SUP245, CR 7.0.5a).
 */
export function proposeContractCompletions(
  state: FabMatchState,
  events: readonly CommittedEvent[],
  processId: ProposedEvent["processId"],
): ProposedEvent[] {
  const combat = state.combat;
  if (
    !combat?.open ||
    !events.some(
      (event) => event.name === "banish" || event.name === "hit" || event.name === "create",
    )
  )
    return [];
  const completions: ProposedEvent[] = [];
  for (const link of [...(combat.closedLinks ?? []), combat.activeLink]) {
    if (!link) continue;
    const participants = [
      {
        controllerId: link.attackingPlayerId,
        instanceId: link.activeAttack.sourceObjectId,
        defending: false,
      },
      ...fabAllDefenders(link).map((instanceId) => ({
        controllerId: link.defendingPlayerId,
        instanceId,
        defending: true,
      })),
    ];
    for (const { controllerId, instanceId, defending } of participants) {
      if (!state.containers.zonesByPlayerId[controllerId]?.combatChain.includes(instanceId))
        continue;
      const source = snapshotObject(state, instanceId, controllerId, "combatChain");
      for (const ability of source.current.abilities) {
        const task = contractTaskFromAbility(ability);
        if (!task) continue;
        const whileDefending =
          ability.kind === "static" &&
          ability.staticKind === "while" &&
          ability.condition?.type === "has-status" &&
          ability.condition.status === "defending";
        if (defending !== whileDefending) continue;
        if (!satisfiesContractHero(state, controllerId, task)) continue;
        for (const event of events) {
          if (!eventCompletesTask(state, source, event, controllerId, task)) continue;
          completions.push({
            name: "complete-contract",
            processId,
            cause: { kind: "rule", rule: "contract-progress", controllerId },
            controllerId,
            source,
            affected: [source],
            bindings: { contract: source },
            data: { actorId: controllerId, object: source },
          });
        }
      }
    }
  }
  return completions;
}
