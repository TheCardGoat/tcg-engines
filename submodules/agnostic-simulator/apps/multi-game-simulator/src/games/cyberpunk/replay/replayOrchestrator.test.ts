import { describe, expect, it } from "vite-plus/test";
import { CyberpunkTestEngine, P1, P2 } from "@tcg/cyberpunk-engine";
import type { ReplayPlaybackV1 } from "@tcg/game-page-contract";

import { DEFAULT_SCENARIO, getScenario } from "../engine/fixtures/scenarios.js";
import { projectSimulatorValueForLive } from "../engine/live/matchContext";
import { playbackFor } from "../testing/replay-fixture";
import { CyberpunkReplayOrchestrator } from "./replayOrchestrator.ts";

describe("CyberpunkReplayOrchestrator", () => {
  it("maps an engine state version to the exact replay cursor or nearest prior cursor", () => {
    const initialState = getScenario(DEFAULT_SCENARIO).build().getState();
    const playback: ReplayPlaybackV1 = {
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
        steps: [step(4, 1), step(7, 2)],
        metadata: {
          totalMoves: 2,
          totalTurns: 2,
          createdAt: "2026-08-13T00:00:00.000Z",
        },
      },
    };
    const orchestrator = new CyberpunkReplayOrchestrator(playback);

    expect(orchestrator.cursorForStateVersion(7)).toBe(2);
    expect(orchestrator.cursorForStateVersion(6)).toBe(1);
    orchestrator.goToStateVersion(7);
    expect(orchestrator.currentStep).toBe(2);
    expect(orchestrator.currentState.ctx.stateID).toBe(7);
    orchestrator.dispose();
  });

  it("maps the patched viewer projection and board state to the same seats in hosted replays", () => {
    const source = CyberpunkTestEngine.createWithFixture({ deck: 34 }, { deck: 33 });
    const projection = source.getFilteredView(P1);
    const playback = playbackFor(projection, [
      {
        patches: [{ op: "replace" as const, path: "/stateID", value: 4 }],
        acceptedMove: {
          stateVersion: 4,
          turnNumber: 1,
          actorId: "p1",
          moveId: "gainGig",
          timestamp: 4,
        },
        logs: [],
      },
    ]);

    const hosted = projectSimulatorValueForLive(playback, { player: "guest-1", opponent: "bot-2" });
    const orchestrator = new CyberpunkReplayOrchestrator(hosted);

    expect(orchestrator.currentState.ctx.matchId).toBe("match-1");
    orchestrator.nextStep();
    const { state, viewerProjection } = orchestrator.currentFrame;
    expect(state.ctx.stateID).toBe(4);
    expect(state.ctx.playerIds).toEqual([P1, P2]);
    expect(state.G.players[P1]?.zones.deck).toEqual([]);
    expect(state.G.players[P2]?.zones.deck).toEqual([]);
    expect(viewerProjection?.players[P1]?.zones.deck).toBe(34);
    expect(viewerProjection?.players[P2]?.zones.deck).toBe(33);
    orchestrator.dispose();
  });

  it("keeps wrapped replay counts separate from hidden cards, including an empty deck", () => {
    const game = CyberpunkTestEngine.createWithFixture({ deck: 1 }, { deck: 12 });
    const initialState = { engineSnapshot: { state: game.getFilteredView(P1) } };
    const playback = playbackFor(initialState, [
      {
        ...step(1, 1),
        patches: [{ op: "replace", path: "/engineSnapshot/state/players/p1/zones/deck", value: 0 }],
      },
    ]);
    const orchestrator = new CyberpunkReplayOrchestrator(playback);

    expect(orchestrator.currentFrame.viewerProjection?.players[P1]?.zones.deck).toBe(1);
    orchestrator.nextStep();
    const { state, viewerProjection } = orchestrator.currentFrame;
    expect(viewerProjection?.players[P1]?.zones.deck).toBe(0);
    expect(viewerProjection?.players[P2]?.zones.deck).toBe(12);
    expect(state.G.players[P1]?.zones.deck).toEqual([]);
    expect(state.G.players[P2]?.zones.deck).toEqual([]);
    orchestrator.dispose();
  });

  it("keeps the original deck lists for full engine snapshots", () => {
    const state = CyberpunkTestEngine.createWithFixture({ deck: 4 }, { deck: 7 }).getState();
    const orchestrator = new CyberpunkReplayOrchestrator(playbackFor(state, []));

    const frame = orchestrator.currentFrame;
    expect(frame.viewerProjection).toBeUndefined();
    expect(frame.state.G.players[P1]?.zones.deck).toHaveLength(4);
    expect(frame.state.G.players[P2]?.zones.deck).toHaveLength(7);
    orchestrator.dispose();
  });

  it("replays engine_log wrappers and reveals chat as the cursor passes each timestamp", () => {
    const initialState = getScenario(DEFAULT_SCENARIO).build().getState();
    const playback = playbackFor(initialState, [
      {
        patches: [{ op: "replace", path: "/ctx/stateID", value: 4 }],
        acceptedMove: {
          stateVersion: 4,
          turnNumber: 1,
          actorId: "p1",
          moveId: "mulligan",
          timestamp: 1_000,
        },
        logs: [
          {
            tag: "engine_log",
            ts: 1_000,
            data: {
              moveType: "mulligan",
              playerId: "p1",
              timestamp: 1_000,
              turnNumber: 1,
              public: [
                {
                  key: "cyberpunk.move.mulligan",
                  values: { playerId: "p1", drawnCount: 6 },
                },
              ],
            },
          },
        ],
      },
    ]);
    playback.chatMessages = [
      {
        id: "early",
        senderPlayerId: "p1",
        senderSeat: 1,
        kind: "preset",
        presetKey: "good_luck",
        timestamp: 0,
      },
      {
        id: "late",
        senderPlayerId: "p2",
        senderSeat: 2,
        kind: "text",
        text: "gg",
        timestamp: 5_000,
      },
    ];
    const orchestrator = new CyberpunkReplayOrchestrator(playback);

    expect(orchestrator.currentMoveLogs).toEqual([]);
    expect(orchestrator.currentChatMessages.map((message) => message.id)).toEqual(["early"]);
    orchestrator.nextStep();
    expect(orchestrator.currentMoveLogs.map((log) => log.type)).toEqual(["mulligan"]);
    expect(orchestrator.currentChatMessages.map((message) => message.id)).toEqual([
      "early",
      "late",
    ]);
    orchestrator.dispose();
  });
});

function step(stateVersion: number, turnNumber: number) {
  return {
    patches: [{ op: "replace" as const, path: "/ctx/stateID", value: stateVersion }],
    acceptedMove: {
      stateVersion,
      turnNumber,
      actorId: "p1",
      moveId: "test-move",
      timestamp: stateVersion,
    },
    logs: [],
  };
}
