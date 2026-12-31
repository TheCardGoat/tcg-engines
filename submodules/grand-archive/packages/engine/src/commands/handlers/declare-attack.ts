import type { GrandArchivePlayerId } from "../../game/identity.ts";
import { proposeGrandArchiveAttackDeclaration } from "../../procedures/combat/combat.ts";
import type { GrandArchiveCommandFor } from "../command-router.ts";
import type { GrandArchiveCommandTransition } from "../../kernel/command-results.ts";
import { GrandArchiveUnsupportedRuleError } from "../../procedures/effects/evaluation.ts";
import { activeGrandArchiveRequiredAttackRules } from "../../procedures/combat/required-attacks.ts";
import type { GrandArchiveCommandHandlerContext } from "../handler-context.ts";
import { grandArchiveActivationFailure } from "./activation-failure.ts";

export function handleGrandArchiveDeclareAttack(
  context: GrandArchiveCommandHandlerContext,
  playerId: GrandArchivePlayerId,
  command: GrandArchiveCommandFor<"declare-attack">,
): GrandArchiveCommandTransition {
  const original = context.getState();
  try {
    return context.commit(
      proposeGrandArchiveAttackDeclaration(
        context.getProgram(),
        context.getState(),
        playerId,
        command,
      ),
    );
  } catch (error) {
    context.replaceState(original);
    if (
      error instanceof Error &&
      !(error instanceof GrandArchiveUnsupportedRuleError) &&
      activeGrandArchiveRequiredAttackRules(
        context.getProgram(),
        context.getState(),
        command.attackerId,
        command.targetIds,
        playerId,
      ).length > 0
    ) {
      return context.commit([
        {
          type: "attack-declaration-attempted",
          attackerId: command.attackerId,
          targetIds: command.targetIds,
          declared: false,
          failureReason: error.message,
          actorId: playerId,
          cause: { kind: "command", move: "declare-attack" },
        },
      ]);
    }
    return grandArchiveActivationFailure(context, error);
  }
}
