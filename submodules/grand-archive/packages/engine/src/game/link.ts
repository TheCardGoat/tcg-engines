import type {
  GrandArchiveCardFilter,
  GrandArchiveKeyword,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";
import {
  matchesGrandArchiveCardFilter,
  type GrandArchiveEvaluationContext,
} from "../procedures/effects/evaluation.ts";
import type { GrandArchiveMatchProgram } from "../kernel/match-program.ts";
import type { GrandArchiveCardInstance, GrandArchiveMatchState } from "./model.ts";
import {
  grandArchiveObjectActiveKeywords,
  grandArchiveObjectHasActiveKeyword,
} from "../rules/abilities/intrinsic-keywords.ts";
import type { GrandArchiveObjectId } from "./identity.ts";

export const GRAND_ARCHIVE_LINK_TARGET_BINDING = "intrinsic-link-target";

/** Link Shield 2.1: a single sacrifice requirement cannot select a shield and its host. */
export function assertGrandArchiveSacrificeGroup(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  selectedIds: readonly GrandArchiveObjectId[],
): void {
  if (grandArchiveSacrificeConflicts(program, state, selectedIds).length)
    throw new Error("A sacrifice group cannot include both a Link Shield and its linked object");
}

function grandArchiveSacrificeConflicts(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  selectedIds: readonly GrandArchiveObjectId[],
): readonly (readonly [GrandArchiveObjectId, GrandArchiveObjectId])[] {
  if (selectedIds.length < 2) return [];
  const conflicts: [GrandArchiveObjectId, GrandArchiveObjectId][] = [];
  const selected = new Set(selectedIds);
  for (const id of selectedIds) {
    const object = state.objects[id];
    if (
      object?.zone === "field" &&
      object.hostId &&
      selected.has(object.hostId) &&
      grandArchiveLinkIsLegal(program, state, object) &&
      grandArchiveObjectHasActiveKeyword(program, state, object, "link-shield")
    )
      conflicts.push([object.id, object.hostId]);
  }
  return conflicts;
}

/** Maximum legal membership, without enumerating exponentially many subsets.
 * Each object has at most one host, so every conflict component is a tree or
 * a single cycle with trees attached. A leaf can always replace its neighbor
 * in a maximum independent set; after removing leaves only cycles remain. */
export function grandArchiveMaximumSacrificeGroupSize(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  eligibleIds: readonly GrandArchiveObjectId[],
): number {
  const graph = new Map(eligibleIds.map((id) => [id, new Set<GrandArchiveObjectId>()]));
  for (const [shield, host] of grandArchiveSacrificeConflicts(program, state, eligibleIds)) {
    graph.get(shield)!.add(host);
    graph.get(host)!.add(shield);
  }
  const leaves = [...graph.keys()].filter((id) => graph.get(id)!.size <= 1);
  const remove = (id: GrandArchiveObjectId) => {
    const neighbors = graph.get(id);
    if (!neighbors) return;
    graph.delete(id);
    for (const neighbor of neighbors) {
      const edges = graph.get(neighbor);
      edges?.delete(id);
      if (edges?.size === 1) leaves.push(neighbor);
    }
  };
  let maximum = 0;
  while (leaves.length) {
    const id = leaves.pop()!;
    const edges = graph.get(id);
    if (!edges) continue;
    const neighbor = edges.values().next().value;
    maximum++;
    remove(id);
    if (neighbor !== undefined) remove(neighbor);
  }
  while (graph.size) {
    const first = graph.keys().next().value!;
    const pending = [first];
    const component = new Set<GrandArchiveObjectId>();
    while (pending.length) {
      const id = pending.pop()!;
      if (component.has(id)) continue;
      component.add(id);
      for (const neighbor of graph.get(id) ?? []) pending.push(neighbor);
    }
    maximum += Math.floor(component.size / 2);
    for (const id of component) graph.delete(id);
  }
  return maximum;
}

type GrandArchiveLinkKeyword = Extract<GrandArchiveKeyword, { readonly name: "link" }>;

type LinkDerivationContext = Pick<
  GrandArchiveEvaluationContext,
  | "derivingProperties"
  | "characteristicOverrides"
  | "numericOverrides"
  | "keywordOverrides"
  | "skipCrossObjectKeywordDerivation"
>;

function linkTargetFilter(target: GrandArchiveLinkKeyword["target"]): GrandArchiveCardFilter {
  switch (target) {
    case "ally":
      return { kind: "type", oneOf: ["ALLY"] };
    case "unit":
      return { kind: "type", oneOf: ["ALLY", "CHAMPION"] };
    case "champion":
      return { kind: "type", oneOf: ["CHAMPION"] };
    case "non-champion-object":
      return { kind: "not", filter: { kind: "type", oneOf: ["CHAMPION"] } };
    case "item-or-weapon":
      return { kind: "type", oneOf: ["ITEM", "WEAPON"] };
    case "regalia":
      return { kind: "supertype", oneOf: ["REGALIA"] };
    case "automaton-ally":
      return {
        kind: "all",
        filters: [
          { kind: "type", oneOf: ["ALLY"] },
          { kind: "subtype", oneOf: ["AUTOMATON"] },
        ],
      };
    case "polearm-weapon":
      return {
        kind: "all",
        filters: [
          { kind: "type", oneOf: ["WEAPON"] },
          { kind: "subtype", oneOf: ["POLEARM"] },
        ],
      };
    case "sword-weapon":
      return {
        kind: "all",
        filters: [
          { kind: "type", oneOf: ["WEAPON"] },
          { kind: "subtype", oneOf: ["SWORD"] },
        ],
      };
    case "warrior-weapon":
      return {
        kind: "all",
        filters: [
          { kind: "type", oneOf: ["WEAPON"] },
          { kind: "class", oneOf: ["WARRIOR"] },
        ],
      };
    default:
      return assertNever(target);
  }
}

export function grandArchiveActiveLinkKeywords(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  context: LinkDerivationContext = {},
): readonly GrandArchiveLinkKeyword[] {
  const keywords =
    context.keywordOverrides?.get(object.id) ??
    grandArchiveObjectActiveKeywords(program, state, object, context);
  return keywords.filter((keyword): keyword is GrandArchiveLinkKeyword => keyword.name === "link");
}

function activeLinkFilter(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  context: LinkDerivationContext = {},
): GrandArchiveCardFilter | undefined {
  const filters = grandArchiveActiveLinkKeywords(program, state, object, context).map((keyword) =>
    linkTargetFilter(keyword.target),
  );
  if (filters.length === 0) return undefined;
  return filters.length === 1 ? filters[0] : { kind: "any", filters };
}

export function grandArchiveLinkChoiceCandidates(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
): GrandArchiveTargetDeclaration["candidates"] | undefined {
  const filter = activeLinkFilter(program, state, object);
  return filter
    ? {
        kind: "object",
        zones: ["field"],
        filter,
      }
    : undefined;
}

export function grandArchiveLinkTargetDeclaration(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
): GrandArchiveTargetDeclaration | undefined {
  const candidates = grandArchiveLinkChoiceCandidates(program, state, object);
  if (!candidates) return undefined;
  return {
    id: GRAND_ARCHIVE_LINK_TARGET_BINDING,
    kind: "target",
    declared: "announcement",
    chooser: "controller",
    count: { kind: "exactly", amount: 1 },
    candidates,
  };
}

export function grandArchiveLinkIsLegal(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  context: LinkDerivationContext = {},
): boolean {
  const filter = activeLinkFilter(program, state, object, context);
  if (!filter || object.zone !== "field" || !object.hostId) return false;
  const linked = state.objects[object.hostId];
  if (!linked || linked.zone !== "field" || linked.id === object.id) return false;
  // Link 4: leaving the field breaks the link even when the host returns
  // before the next state-based check. Stop at the creation of this Link.
  for (let index = state.eventHistory.length - 1; index >= 0; index -= 1) {
    const event = state.eventHistory[index]!;
    if (
      (event.type === "object-moved" &&
        event.objectId === object.id &&
        event.from !== "field" &&
        event.to === "field") ||
      (event.type === "object-link-changed" && event.objectId === object.id) ||
      (event.type === "object-created" && event.object.id === object.id) ||
      (event.type === "tokens-summoned" && event.objects.some((token) => token.id === object.id))
    )
      break;
    if (
      (event.type === "object-moved" &&
        event.objectId === linked.id &&
        event.from === "field" &&
        event.to !== "field") ||
      (event.type === "object-removed-from-game" &&
        event.object.id === linked.id &&
        event.object.zone === "field")
    )
      return false;
  }
  return matchesLinkHost(program, state, object, linked, filter, context);
}

export function grandArchiveCanLinkTo(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  linked: GrandArchiveCardInstance,
): boolean {
  if (object.zone !== "field" || linked.zone !== "field" || object.id === linked.id) return false;
  const filter = activeLinkFilter(program, state, object, {});
  return !!filter && matchesLinkHost(program, state, object, linked, filter, {});
}

function matchesLinkHost(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  linked: GrandArchiveCardInstance,
  filter: GrandArchiveCardFilter,
  context: LinkDerivationContext,
): boolean {
  const evaluation: GrandArchiveEvaluationContext = {
    derivingProperties: context.derivingProperties,
    characteristicOverrides: context.characteristicOverrides,
    numericOverrides: context.numericOverrides,
    keywordOverrides: context.keywordOverrides,
    skipCrossObjectKeywordDerivation: context.skipCrossObjectKeywordDerivation,
    program,
    state,
    controllerId: object.controllerId,
    sourceId: object.id,
    abilityBearerId: object.id,
    candidateId: linked.id,
    bindings: {},
  };
  return matchesGrandArchiveCardFilter(linked, filter, evaluation);
}

/** Linked / Linked to 1–2: a legal direct edge is bilateral, never transitive. */
export function grandArchiveObjectsAreLinked(
  first: GrandArchiveCardInstance,
  second: GrandArchiveCardInstance,
  context: GrandArchiveEvaluationContext,
): boolean {
  if (first.id === second.id || first.zone !== "field" || second.zone !== "field") return false;
  return (
    (first.hostId === second.id &&
      grandArchiveLinkIsLegal(context.program, context.state, first, context)) ||
    (second.hostId === first.id &&
      grandArchiveLinkIsLegal(context.program, context.state, second, context))
  );
}

function assertNever(value: never): never {
  throw new Error(`Unhandled Grand Archive Link target: ${JSON.stringify(value)}`);
}
