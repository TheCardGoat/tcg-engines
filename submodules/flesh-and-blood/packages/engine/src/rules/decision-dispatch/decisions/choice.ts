import type { FabLayerResolutionResult } from "../result.ts";
import type { LayerDecisionCtx } from "./context.ts";
import { createFabEffectResolutionDecision } from "../../../kernel/decision-builders.ts";
import { availableChoiceOptionIndexes } from "../../proposals/shared.ts";
import { publishFabDecision } from "../../../kernel/decision-state.ts";

export function handleChoice(ctx: LayerDecisionCtx<"choice">): FabLayerResolutionResult {
  const { state, layer, process, decision } = ctx;

  // Only publish arms the controller can actually pay: an option whose
  // at-resolution pool is provably empty is not a legal choice. Original
  // option indexes stay stable so `option-N` answers keep addressing the
  // catalog-encoded option list.
  const availableIndexes = availableChoiceOptionIndexes(state, layer, decision.effect);
  publishFabDecision(
    state,
    createFabEffectResolutionDecision(state, {
      actorId: layer.controllerId,
      label: `Choose an effect for ${layer.source.current.names.join(" // ") || layer.layerId}.`,
      options: availableIndexes.flatMap((index) => {
        const option = decision.effect.options[index];
        // top-or-bottom synthetic choice: two move-card options differing only by position.
        if (
          option.type === "move-card" &&
          (option.to.position === "top" || option.to.position === "bottom")
        ) {
          return [
            {
              id: `option-${index}`,
              label: option.to.position === "top" ? "Top of deck" : "Bottom of deck",
            },
          ];
        }
        if (option.type === "equip" && option.zone) {
          return [
            { id: "option-" + index, label: "Equip to " + option.zone.replace("equipment-", "") },
          ];
        }
        if (option.type === "create-token" && option.token) {
          const recipient =
            option.controller === "opponent"
              ? " for opponent"
              : option.controller === "controller"
                ? " for yourself"
                : "";
          return [
            {
              id: "option-" + index,
              label: "Create " + option.token.replaceAll("-", " ") + recipient,
            },
          ];
        }
        if (
          option.type === "choice" &&
          option.options.every((child) => child.type === "intimidate")
        ) {
          return [{ id: "option-" + index, label: "Intimidate a hero" }];
        }
        if (
          option.type === "intimidate" &&
          (option.target === "controller" || option.target === "opponent")
        ) {
          return [
            {
              id: "option-" + index,
              label: option.target === "controller" ? "Intimidate yourself" : "Intimidate opponent",
            },
          ];
        }
        return [{ id: `option-${index}`, label: option.type }];
      }),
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
