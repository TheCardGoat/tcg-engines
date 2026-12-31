import type { FabEffect } from "@tcg/flesh-and-blood-types";
import type { FabEffectProposalResult, ProposalContext } from "../shared.ts";
import { prependRandomIndex, unsupported } from "../shared.ts";
import { proposeEffect } from "../propose-effect.ts";
import { nextRandom } from "../../../random.ts";

/**
 * "Choose and create a Might/Vigor/…" token — resolves the chosen option
 * (or random when printed) into a create-token proposal under the chooser
 * (or explicit controller).
 */
export function proposeChooseAndCreateToken(
  ctx: ProposalContext,
  effect: FabEffect & { type: "choose-and-create-token" },
): FabEffectProposalResult {
  const { state, layer } = ctx;
  if (effect.options.length === 0) {
    return unsupported(effect, "choose-and-create-token has no options");
  }

  const key = ctx.effectPath.join(".");
  let chosen = ctx.effectOptions[key];
  const index = effect.random
    ? Math.floor(nextRandom(state.rngState).value * effect.options.length)
    : null;
  if (index !== null) chosen = effect.options[index]!;
  else if (chosen === undefined) chosen = effect.options[0]!;
  if (!effect.options.includes(chosen)) {
    return unsupported(effect, "choose-and-create-token selection not in options");
  }

  const creation = (token: string): FabEffect => ({
    type: "create-token",
    token,
    controller: effect.controller ?? effect.chooser,
    creator: effect.creator ?? "effect-controller",
    count: 1,
  });
  const result = proposeEffect(
    {
      ...ctx,
      effectPath: [...ctx.effectPath, 0],
      targetPath: `${ctx.targetPath}:chosen-token`,
      layer: {
        ...layer,
        bindings: {
          ...layer.bindings,
          "chosen-token": chosen,
          chosenToken: chosen,
        },
      },
    },
    effect.create === "unchosen"
      ? {
          type: "sequence",
          steps: effect.options.filter((token) => token !== chosen).map(creation),
        }
      : creation(chosen),
  );
  return index === null ? result : prependRandomIndex(ctx, effect.options.length, index, result);
}
