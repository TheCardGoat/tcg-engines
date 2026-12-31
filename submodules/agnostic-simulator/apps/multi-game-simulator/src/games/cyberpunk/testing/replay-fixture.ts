import { CyberpunkTestEngine, P1, P2 } from "@tcg/cyberpunk-engine";
import type { ReplayPlaybackV1 } from "@tcg/game-page-contract";

export function playbackFor(
  initialState: ReplayPlaybackV1["replay"]["initialState"],
  steps: ReplayPlaybackV1["replay"]["steps"],
): ReplayPlaybackV1 {
  return {
    schemaVersion: 1,
    trust: "server_authoritative",
    publishedAt: "2026-08-13T00:00:00.000Z",
    replay: {
      version: 3,
      gameType: "cyberpunk",
      matchId: "match-1",
      gameId: "game-1",
      seed: "seed-1",
      participants: [
        { id: "p1", displayName: "Player 1", seat: 1 },
        { id: "p2", displayName: "Player 2", seat: 2 },
      ],
      initialState,
      checkpoints: [{ cursor: 0, state: initialState }],
      steps,
      metadata: {
        totalMoves: steps.length,
        totalTurns: 1,
        createdAt: "2026-08-13T00:00:00.000Z",
      },
    },
  };
}

export function deckCountReplay(): ReplayPlaybackV1 {
  const game = CyberpunkTestEngine.createWithFixture(
    { deck: 34 },
    { deck: 34 },
    { activePlayerId: P2 },
  );
  return playbackFor(game.getFilteredView(P1), [
    {
      acceptedMove: {
        stateVersion: 1,
        turnNumber: 1,
        actorId: P2,
        moveId: "test-move",
        timestamp: 1,
      },
      patches: [
        { op: "replace", path: "/players/p2/zones/deck", value: 33 },
        { op: "replace", path: "/activePlayerId", value: P1 },
      ],
      logs: [],
    },
  ]);
}
