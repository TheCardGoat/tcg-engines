import type { GrandArchiveEffect, GrandArchiveTargetDeclaration } from "@tcg/grand-archive-types";
import type { GrandArchiveGeneratedTrigger, GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveEventMeta, GrandArchiveProposedEvent } from "../../kernel/events.ts";

type ReflexiveSource =
  | { readonly sourceId: NonNullable<GrandArchiveGeneratedTrigger["sourceId"]> }
  | { readonly masterySource: NonNullable<GrandArchiveGeneratedTrigger["masterySource"]> };

/** Queue the follow-up for normal trigger collection when the current action finishes. */
export function grandArchiveReflexiveTriggerEvent(
  state: GrandArchiveMatchState,
  source: ReflexiveSource,
  effect: GrandArchiveEffect,
  context: Pick<GrandArchiveGeneratedTrigger, "controllerId" | "bindings" | "variables"> & {
    readonly targets?: readonly GrandArchiveTargetDeclaration[];
    readonly cause: NonNullable<GrandArchiveEventMeta["cause"]>;
  },
  offset = 0,
): GrandArchiveProposedEvent {
  const ordinal = state.nextGeneratedTriggerOrdinal + offset;
  return {
    type: "reflexive-trigger-generated",
    trigger: {
      id: `reflexive-trigger-${ordinal}`,
      ...source,
      controllerId: context.controllerId,
      ability: {
        id: `reflexive-${ordinal}-a1`,
        kind: "triggered",
        text: "Reflexive triggered effect.",
        trigger: { kind: "event", event: { name: "effect-resolved" } },
        ...(context.targets ? { targets: context.targets } : {}),
        effect,
      },
      bindings: context.bindings,
      variables: context.variables,
      createdAtVersion: state.stateVersion,
    },
    cause: context.cause,
  };
}
