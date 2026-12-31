import type { FabCommandFor } from "../command-router.ts";
import type { FabCommandHandlerContext, FabCommandHandlerResult } from "../handler-context.ts";
import { declareFabDefenders } from "../../procedures/combat/defense.ts";

export function handleDefend(
  context: FabCommandHandlerContext,
  actorId: string,
  command: FabCommandFor<"defend">,
): FabCommandHandlerResult {
  const state = context.state;
  const combat = state.combat;
  if (!combat?.activeLink || combat.step !== "defend") {
    return {
      accepted: false,
      error: "Defenders can only be declared in the Defend Step.",
      errorCode: "not_defend_step",
    };
  }
  if (!combat.defenseDeclarationPending) {
    return {
      accepted: false,
      error: "Defenders have already been declared for this chain link.",
      errorCode: "defense_already_declared",
    };
  }
  if (combat.activeLink.defendingPlayerId !== actorId) {
    return {
      accepted: false,
      error: "Only the defending hero may declare defenders.",
      errorCode: "not_defending_player",
    };
  }

  const declared = declareFabDefenders(
    state,
    actorId,
    command.instanceIds,
    context.transactionOptions(),
  );
  if (!declared.accepted) return declared;
  return {
    accepted: true,
    move: "defend",
    actorId,
    state: context.state,
    outcome: { kind: "applied" },
  };
}
