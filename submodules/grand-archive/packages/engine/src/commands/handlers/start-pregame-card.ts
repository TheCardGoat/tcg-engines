import {
  grandArchivePregameFieldStarts,
  grandArchivePreShuffleEvents,
} from "../../procedures/game-flow/pregame.ts";
import type { GrandArchiveCommandFor } from "../command-router.ts";
import type { GrandArchiveCommandTransition } from "../../kernel/command-results.ts";
import type { GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveCommandHandlerContext } from "../handler-context.ts";

export function handleGrandArchiveStartPregameCard(
  context: GrandArchiveCommandHandlerContext,
  playerId: GrandArchivePlayerId,
  command: GrandArchiveCommandFor<"start-pregame-card">,
): GrandArchiveCommandTransition {
  const state = context.getState();
  const choice = grandArchivePregameFieldStarts(context.getProgram(), state, playerId).find(
    (c) => c.cardId === command.cardId,
  );
  if (!choice)
    return context.failure("illegal-command", "No matching pre-game field action is available");
  if (choice.from === "main-deck")
    return context.commit(grandArchivePreShuffleEvents(state, playerId, choice));
  return context.commit([
    {
      type: "object-moved",
      objectId: choice.cardId,
      from: "material-deck",
      to: "field",
      newControllerId: playerId,
      actorId: playerId,
      cause: { kind: "command", move: "start-pregame-card" },
    },
  ]);
}
