import { createFabOrderingDecision } from "../../../kernel/decision-builders.ts";
import { publishFabDecision } from "../../../kernel/decision-state.ts";
import type { FabLayerResolutionResult } from "../result.ts";
import type { LayerDecisionCtx } from "./context.ts";

export function handleOrderSubjects(
  ctx: LayerDecisionCtx<"order-subjects">,
): FabLayerResolutionResult {
  const { state, layer, process, decision } = ctx;
  publishFabDecision(
    state,
    createFabOrderingDecision(state, {
      actorId: decision.actorId,
      label: `Choose the order for ${layer.source.current.names.join(" // ")}.`,
      entries: decision.entries,
      continuation: {
        kind: "effect-resolution",
        processId: process.processId,
        layerId: layer.layerId,
        effectPath: decision.path,
      },
    }),
  );
  return { accepted: true, state };
}
