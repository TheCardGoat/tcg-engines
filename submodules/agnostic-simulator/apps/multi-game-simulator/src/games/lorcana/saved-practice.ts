import { CardsMapsSchema } from "@tcg/game-page-contract";
import { createAcceptedMoveRecord, createEngineLogRecord } from "@tcg/lorcana-engine";
import { fullState } from "./replay-fork";
import { restorePracticeSession, type createPracticeSession } from "./practice-session";

type Session = ReturnType<typeof createPracticeSession>;
export function restoreSavedPractice(state: unknown, resources: unknown) {
  if (!fullState(state)) throw new Error("The saved game has no complete board.");
  const maps = CardsMapsSchema.parse(resources);
  if (
    !state.ctx.playerIds.every((id) => maps.owners[id]?.length) ||
    !Object.keys(maps.cardInstances).every((id) =>
      Object.hasOwn(state.ctx.zones.private.cardIndex, id),
    )
  ) {
    throw new Error("The saved game is missing its original cards.");
  }
  return restorePracticeSession(state, maps, true);
}

export function practiceHistoryCursor(session: Session) {
  return {
    moves: session.server.getMoveHistory().length,
    logs: session.server.getMoveLogHistory().length,
  };
}

// A client action is one durable snapshot. Keep every accepted command and
// player log produced by that action together under its committed version.
export function practiceWrite(
  session: Session,
  gameId: string,
  seats: readonly string[],
  cursor: ReturnType<typeof practiceHistoryCursor>,
  version: number | null,
  moveType: string,
) {
  const state = session.server.getState();
  const nextVersion = version === null ? 0 : version + 1;
  const moves = session.server.getMoveHistory().slice(cursor.moves);
  const logs = session.server.getMoveLogHistory().slice(cursor.logs);
  const acceptedMoves = moves.map((moveEntry) => {
    const seat = session.clients.findIndex(
      (client) => client.getClientPlayerId() === moveEntry.playerId,
    );
    return createAcceptedMoveRecord({
      gameId,
      actorId: seats[seat] ?? moveEntry.playerId ?? seats[0]!,
      moveEntry,
      sourceAuthority: "client",
      stateVersion: nextVersion,
    });
  });
  const engineLogs = logs
    .filter((log) => log.moveType !== "turnStart" && log.moveType !== "gameEnd")
    .map((log) =>
      createEngineLogRecord({ gameId, log, sourceAuthority: "client", stateVersion: nextVersion }),
    );
  return {
    gameId,
    expectedVersion: version,
    version: nextVersion,
    state,
    cardsMaps: session.cardsMaps,
    moveType: acceptedMoves.at(-1)?.moveId ?? moveType,
    actorId: acceptedMoves.at(-1)?.actorId ?? seats[0]!,
    acceptedMoves,
    engineLogs,
  };
}
