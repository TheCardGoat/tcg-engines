import { createPlayerId, type LorcanaProjectedBoardView } from "@tcg/lorcana-engine";
import type { PostGameRecordEnvelope } from "@/features/simulator/post-game/notes-api.js";

export function createForfeitReasonPreviewRecord(reason: string): PostGameRecordEnvelope {
  const board = createForfeitReasonPreviewBoard(reason);
  return {
    gameId: board.gameID,
    matchId: board.matchID,
    note: "",
    postGame: {
      source: "redis",
      gameId: board.gameID,
      matchId: board.matchID,
      status: "completed",
      winnerId: board.winner,
      reason,
      createdAt: "2026-01-01T00:00:00Z",
      completedAt: "2026-01-01T00:10:00Z",
      durationMs: 600000,
      authority: "server",
      matchType: "testing",
      players: [
        {
          id: "player_one",
          side: "playerOne",
          displayName: "Player One",
          username: null,
          mmr: null,
        },
        {
          id: "player_two",
          side: "playerTwo",
          displayName: "Player Two",
          username: null,
          mmr: null,
        },
      ],
      board,
      acceptedMoves: [],
      engineLogs: [],
    },
  };
}

/** Controlled terminal projection for presentation QA; it simulates no connection or clock. */
export function createForfeitReasonPreviewBoard(reason: string): LorcanaProjectedBoardView {
  const playerOne = createPlayerId("player_one");
  const playerTwo = createPlayerId("player_two");
  const emptyPlayer = () => ({
    lore: 0,
    hand: [],
    play: [],
    inkwell: [],
    discard: [],
    deckCount: 40,
    handCount: 0,
    inkDrops: 0,
    canAddCardToInkwell: false,
  });
  return {
    gameID: "forfeit-reason-preview",
    matchID: "forfeit-reason-preview",
    stateID: 1,
    playerOrder: [playerOne, playerTwo],
    turnPlayer: playerOne,
    priorityPlayer: null,
    turnNumber: 9,
    pendingMulligan: [],
    status: "finished",
    winner: playerTwo,
    reason,
    timerView: { serverTimestamp: 0, players: {} },
    players: { [playerOne]: emptyPlayer(), [playerTwo]: emptyPlayer() },
    cards: {},
    activeEffects: [],
    pendingEffects: [],
    bagEffects: [],
  };
}
