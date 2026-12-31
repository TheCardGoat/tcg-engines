import type { GrandArchiveObjectId } from "@tcg/grand-archive-engine/runtime";
import { previewGrandArchiveMaterialization } from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect } from "vitest";

/** Pay one random memory and a separately chosen, public cost. */
export function materializeWithPublicSelection(
  game: GrandArchiveTestEngine,
  cardId: GrandArchiveObjectId,
  eligible: readonly GrandArchiveObjectId[],
  invalid: GrandArchiveObjectId,
): void {
  const player = game.player("player-one");
  const preview = (ids?: readonly GrandArchiveObjectId[]) =>
    previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: player.id,
      expectedStateVersion: game.state.stateVersion,
      command: { move: "materialize", cardId, ...(ids ? { costSelections: [ids] } : {}) },
      confirmedMemoryAmount: 1,
    });
  const before = structuredClone(game.state);
  const missing = preview();
  expect(missing.status, JSON.stringify(missing)).toBe("incomplete");
  expect(missing.paymentSteps.at(-1)).toMatchObject({
    kind: "cost-selection",
    candidateIds: eligible,
    minimum: eligible.length,
    maximum: eligible.length,
  });
  expect(preview([invalid, ...eligible.slice(1)]).status).toBe("invalid");
  const ready = preview(eligible);
  expect(ready.status, JSON.stringify(ready)).toBe("ready");
  expect(game.state).toEqual(before);
  if (ready.status !== "ready") throw new Error("Missing materialization command");
  player.execute(ready.command);
  expect(player.zone("memory")).toHaveLength(0);
}
