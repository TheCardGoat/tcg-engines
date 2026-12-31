import type { ViewRoleContext } from "#core";
import type { PendingActionEffect } from "../types";

/** Cost candidates may refer to a hand; only that payer may inspect them. */
export function effectPaymentForViewer(
  effect: PendingActionEffect,
  role: ViewRoleContext,
): PendingActionEffect {
  if (role.role === "judge") return effect;
  let view = effect;
  if (
    (effect.resolutionInput.playCardPayments || effect.resolutionInput.playCardPaymentPlan) &&
    !(role.role === "player" && role.playerID === effect.chooserId)
  ) {
    const resolutionInput = { ...effect.resolutionInput };
    delete resolutionInput.playCardPayments;
    delete resolutionInput.playCardPaymentPlan;
    delete resolutionInput.playCardPaymentOriginalSelection;
    view = { ...effect, resolutionInput, selectionContext: undefined };
  }
  if (effect.parentPlayContinuations)
    view = {
      ...view,
      parentPlayContinuations: effect.parentPlayContinuations.filter(
        (frame) => role.role === "player" && role.playerID === frame.cardPlayed.playerId,
      ),
    };
  return view;
}
