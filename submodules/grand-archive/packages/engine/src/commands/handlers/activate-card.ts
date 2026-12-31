import { submitGrandArchiveActivation } from "../../procedures/decisions/continuations/shared-reserve.ts";
import type { GrandArchiveCommandFor } from "../command-router.ts";
import type { GrandArchiveCommandTransition } from "../../kernel/command-results.ts";
import type { GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveCommandHandlerContext } from "../handler-context.ts";
import { grandArchiveActivationFailure } from "./activation-failure.ts";

export function handleGrandArchiveActivateCard(
  context: GrandArchiveCommandHandlerContext,
  playerId: GrandArchivePlayerId,
  command: GrandArchiveCommandFor<"activate-card">,
): GrandArchiveCommandTransition {
  const original = context.getState();
  try {
    return submitGrandArchiveActivation(context, playerId, command);
  } catch (error) {
    context.replaceState(original);
    return grandArchiveActivationFailure(context, error);
  }
}
