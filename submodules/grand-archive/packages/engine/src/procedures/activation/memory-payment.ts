import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import { assertGrandArchiveSacrificeGroup } from "../../game/link.ts";
import { grandArchiveObjectHasActiveKeyword } from "../../rules/abilities/intrinsic-keywords.ts";
import type { GrandArchiveAppliedRule } from "../../rules/state/rule-modifications.ts";
import { matchesGrandArchiveCardFilter } from "../effects/evaluation.ts";

export interface GrandArchiveMemorySources {
  readonly floatingMemoryCardIds?: readonly GrandArchiveObjectId[];
  readonly activeMemoryObjectIds?: readonly GrandArchiveObjectId[];
}

export function declaredMemoryObjects(declaration: GrandArchiveMemorySources) {
  return [
    ...(declaration.floatingMemoryCardIds ?? []),
    ...(declaration.activeMemoryObjectIds ?? []),
  ];
}

export function assertDistinctMemoryObjects(declaration: GrandArchiveMemorySources) {
  const ids = declaredMemoryObjects(declaration);
  if (new Set(ids).size !== ids.length)
    throw new Error(
      declaration.activeMemoryObjectIds?.length
        ? "Memory payment objects must be distinct"
        : "A Floating Memory card cannot be used twice",
    );
}

type Method = "active-memory" | "floating-memory";

function memoryPaymentIssue(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  payerId: GrandArchivePlayerId,
  id: GrandArchiveObjectId,
  method: Method,
  requirements: readonly GrandArchiveAppliedRule[],
) {
  const object = state.objects[id];
  if (method === "active-memory") {
    if (
      !object ||
      object.zone !== "field" ||
      object.controllerId !== payerId ||
      grandArchiveObjectHasActiveKeyword(program, state, object, "immortality") ||
      !grandArchiveObjectHasActiveKeyword(program, state, object, method)
    )
      return "Active Memory requires an eligible controlled object that can be sacrificed";
  } else {
    if (!object || object.zone !== "graveyard" || object.ownerId !== payerId)
      return "Floating Memory payment cards must be in the payer's graveyard";
    if (!grandArchiveObjectHasActiveKeyword(program, state, object, method))
      return "Selected graveyard card does not have active Floating Memory";
  }
  const eligible = requirements.every((rule) => {
    const filter = rule.effect.paymentSourceFilter;
    if (!filter) return true;
    // Restrictions name the payment method. A card with both keywords can only
    // use the one that matches its current zone.
    if (
      filter.kind === "has-keyword" &&
      (filter.keyword === "active-memory" || filter.keyword === "floating-memory")
    )
      return filter.keyword === method;
    return matchesGrandArchiveCardFilter(object, filter, {
      ...rule.evaluation,
      state,
      candidateId: id,
    });
  });
  return eligible ? undefined : "This memory source is excluded by a payment restriction";
}

export function eligibleMemorySources(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  payerId: GrandArchivePlayerId,
  requirements: readonly GrandArchiveAppliedRule[] = [],
): Required<GrandArchiveMemorySources> {
  const floatingMemoryCardIds = state.zones[payerId].graveyard.filter(
    (id) =>
      memoryPaymentIssue(program, state, payerId, id, "floating-memory", requirements) ===
      undefined,
  );
  const activeMemoryObjectIds = Object.values(state.objects)
    .filter(
      (o) =>
        o.zone === "field" &&
        o.controllerId === payerId &&
        memoryPaymentIssue(program, state, payerId, o.id, "active-memory", requirements) ===
          undefined,
    )
    .map((o) => o.id);
  return { floatingMemoryCardIds, activeMemoryObjectIds };
}

export function assertMemoryMethod(
  requirements: readonly GrandArchiveAppliedRule[],
  amount: number,
  activeCount: number,
  remaining: number,
) {
  for (const rule of requirements) {
    const filter = rule.effect.paymentSourceFilter;
    if (filter?.kind !== "has-keyword") continue;
    if (filter.keyword === "active-memory" && activeCount !== amount)
      throw new Error("This memory cost must be paid entirely using Active Memory");
    if (filter.keyword === "floating-memory" && remaining !== 0)
      throw new Error("This memory cost must be paid entirely using Floating Memory");
  }
}

/** Declare both methods against one state. Sacrificing an object cannot also
 * make it available in the graveyard for the same payment. */
export function declaredMemoryPaymentEvents(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  payerId: GrandArchivePlayerId,
  amount: number,
  declaration: GrandArchiveMemorySources,
  requirements: readonly GrandArchiveAppliedRule[],
): readonly GrandArchiveProposedEvent[] {
  const { floatingMemoryCardIds: floating = [], activeMemoryObjectIds: active = [] } = declaration;
  assertDistinctMemoryObjects(declaration);
  if (active.length + floating.length > amount)
    throw new Error("Declared payments exceed the memory cost");
  for (const [ids, method] of [
    [floating, "floating-memory"],
    [active, "active-memory"],
  ] as const) {
    for (const id of ids) {
      const error = memoryPaymentIssue(program, state, payerId, id, method, requirements);
      if (error) throw new Error(error);
    }
  }
  assertGrandArchiveSacrificeGroup(program, state, active);
  return [
    ...floating.map(
      (objectId): GrandArchiveProposedEvent => ({
        type: "object-moved",
        objectId,
        from: "graveyard",
        to: "banishment",
        actorId: payerId,
        cause: { kind: "rule", rule: "pay-floating-memory" },
      }),
    ),
    ...active.map(
      (objectId): GrandArchiveProposedEvent => ({
        type: "object-moved",
        objectId,
        from: "field",
        to: "graveyard",
        actorId: payerId,
        cause: { kind: "rule", rule: "pay-active-memory-sacrifice" },
      }),
    ),
  ];
}
