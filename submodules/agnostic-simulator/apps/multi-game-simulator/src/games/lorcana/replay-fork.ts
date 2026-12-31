import { CardsMapsSchema } from "@tcg/game-page-contract";
import type { LorcanaMatchState } from "@tcg/lorcana-engine";
import { filtered, record } from "./hosted-table";
import { restorePracticeSession } from "./practice-session";

/** Only a private checkpoint keeps the random seed and state; viewer views drop both. */
function carriesRandomState(random: unknown): boolean {
  return record(random) && typeof random.seed === "string" && "state" in random;
}

export function fullState(value: unknown): value is LorcanaMatchState {
  return (
    filtered(value) &&
    carriesRandomState(value.ctx.random) &&
    !!value.ctx.zones.private &&
    record(value.ctx.zones.private.zoneCards) &&
    record(value.ctx.zones.private.cardIndex) &&
    record(value.ctx.zones.private.cardMeta)
  );
}

export function restoreLorcanaFork(frame: unknown) {
  if (!record(frame) || !fullState(frame.state))
    throw new Error("This replay has no playable checkpoint.");
  const state = frame.state;
  const maps = CardsMapsSchema.parse(frame.cardsMaps);
  const index = state.ctx.zones.private.cardIndex;
  if (state.ctx.status.gameEnded) throw new Error("Choose a position before the game ends.");
  if (
    !state.ctx.playerIds.every((id) => maps.owners[id]?.length) ||
    !Object.keys(maps.cardInstances).every((id) => Object.hasOwn(index, id))
  ) {
    throw new Error(
      "This replay contains a public board. A playable checkpoint needs the full decks and hands.",
    );
  }
  return restorePracticeSession(state, maps);
}
