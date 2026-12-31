import { standardSelectionSchema } from "@tcg/riftbound-server-adapter/standard-preparation-contract";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  LiveMatchBootstrapV1,
  MatchInfo,
  MatchSession,
  ReplayPlaybackV1,
} from "@tcg/game-page-contract";
import { MatchSessionSchema } from "@tcg/game-page-contract";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { createRiftboundStandardPregame } from "@tcg/riftbound-server-adapter/standard-preparation";
import { RIFTBOUND_DEMO_DECK } from "../practice";
import { projectAutomatedBoardData } from "@tcg/riftbound-server-adapter/automated-presentation";
import { projectManualTable } from "@tcg/riftbound-tabletop";
import { MatchSessionControllerProvider } from "../../../simulator/MatchSessionProvider";
import {
  EMPTY_SIMULATOR_ROUTE_CONTEXT,
  SimulatorRouteContextProvider,
} from "../../../simulator/providers/route-context";
import { RiftboundHomePage } from "../Home.page";
import { RiftboundPreparationPage } from "../RiftboundPreparation.page";
import { RiftboundLiveMatchLandingPage } from "../LiveMatchLanding.page";
import { RiftboundLiveMatchPage } from "../LiveMatch.page";
import { RiftboundReplayPage } from "../Replay.page";
import { createPopulatedFixtureState } from "./manual-fixture-state";
import { createShowdownFixture } from "./showdown-fixtures";

const gameId = "fixture-riftbound-game";
const match: MatchInfo = {
  matchId: "fixture-riftbound-series",
  gameType: "riftbound",
  format: "best_of_3",
  matchType: "private",
  status: "in_progress",
  gameIds: [gameId],
  participants: [
    { id: "p1", seat: 1, displayName: "Kai" },
    { id: "p2", seat: 2, displayName: "Mira" },
  ],
};
const permissions = {
  act: false,
  chat: false,
  propose: false,
  useManualControls: false,
  concede: false,
  spectate: true,
  viewReplay: true,
  downloadReplay: false,
  forkReplay: false,
};
const route = {
  ...EMPTY_SIMULATOR_ROUTE_CONTEXT,
  gameSlug: "riftbound" as const,
  matchId: match.matchId,
  gameId,
};

function createPreparation(locked: boolean) {
  const deck = RIFTBOUND_DEMO_DECK;
  const adapter = createRiftboundStandardPregame(riftboundCatalog);
  const pool = adapter.createPool({
    formatId: "standard",
    declarations: { chosenChampionId: deck.champion },
    mainDeck: Object.entries({
      main: [deck.champion, ...deck.main],
      legend: [deck.legend],
      battlefield: deck.battlefields,
      rune: deck.runes,
    }).flatMap(([sectionId, cards]) => cards.map((cardId) => ({ sectionId, cardId, quantity: 1 }))),
    inventory: [],
  });
  const now = Date.now();
  const session = MatchSessionSchema.parse({
    phase: "preparation",
    schemaVersion: 2,
    revision: 1,
    match: { ...match, status: "waiting" },
    gameId,
    viewer: {
      role: "player",
      actorId: "p1",
      seat: 1,
      userId: "fixture-player",
      permissions: { ...permissions, act: true },
    },
    preparation: {
      object: "game_pregame",
      kind: "riftbound-standard",
      matchId: match.matchId,
      gameId,
      status: "waiting",
      phase: locked ? "choosing-first-player" : "selecting",
      phaseToken: "fixture-preparation",
      serverTime: new Date(now).toISOString(),
      deadlineAt: new Date(now + 180000).toISOString(),
      turnOrder: { stage: "choosing", chooserId: "p1" },
      playerId: "p1",
      pool,
      selection: adapter.createDefaultSelection(pool),
      player: { playerId: "p1", label: "Kai" },
      opponent: { playerId: "p2", label: "Mira" },
      locked,
      selectionOutcome: locked ? "confirmed" : "pending",
      opponentReady: true,
    },
  });
  if (session.phase !== "preparation") throw new Error("Expected a preparation session");
  return session;
}

function PreparationFixture({ landing }: { landing: boolean }) {
  const [session, setSession] = useState(() => createPreparation(landing));
  const view = session.preparation;
  const controller = (
    <MatchSessionControllerProvider
      value={{
        session,
        refreshing: false,
        error: null,
        refresh: async () => {},
        submitPreparation: async (action) => {
          const revision = session.revision + 1;
          const preparation: Extract<MatchSession, { phase: "preparation" }>["preparation"] =
            action.type === "confirm_preparation"
              ? {
                  ...view,
                  locked: true,
                  selectionOutcome: "confirmed",
                  phase: "choosing-first-player",
                  selection: standardSelectionSchema.parse(action.selection),
                }
              : {
                  ...view,
                  phase: "starting",
                  turnOrder: {
                    stage: "chosen",
                    chooserId: "p1",
                    firstPlayerId: action.firstPlayerId,
                    source: "player",
                  },
                };
          setSession({ ...session, revision, preparation });
          return {
            status: "accepted",
            matchId: match.matchId,
            gameId,
            revision,
            commandId: crypto.randomUUID(),
            phaseToken: view.phaseToken,
          };
        },
      }}
    >
      {landing ? <RiftboundLiveMatchLandingPage /> : <RiftboundPreparationPage session={session} />}
    </MatchSessionControllerProvider>
  );
  return (
    <SimulatorRouteContextProvider
      value={{ ...route, routeKind: landing ? "match-landing" : "live-match", session }}
    >
      {controller}
    </SimulatorRouteContextProvider>
  );
}

function SpectatorFixture({ automated }: { automated: boolean }) {
  const [page] = useState<LiveMatchBootstrapV1>(() => ({
    schemaVersion: 1,
    match,
    viewer: { role: "spectator", spectatorId: "fixture-spectator", permissions },
    capabilities: {
      actions: false,
      chat: false,
      proposals: false,
      manualControls: false,
      spectating: true,
      conceding: false,
      replay: true,
    },
    presence: { players: [], spectatorCount: 1 },
    history: { recentMoves: [], engineLogs: [] },
    game: {
      gameId,
      gameNumber: 1,
      status: "in_progress",
      authority: "server",
      stateVersion: 0,
      view: automated
        ? {
            executionProfile: { id: "riftbound-automated", version: 1, authority: "rules-engine" },
            stateVersion: 0,
            actorIdsByPlayer: { p1: "p1", p2: "p2" },
            ...projectAutomatedBoardData(createShowdownFixture("focus")),
          }
        : projectManualTable(createPopulatedFixtureState(), null),
    },
  }));
  return (
    <SimulatorRouteContextProvider
      value={{ ...route, routeKind: "live-match", matchPageData: page }}
    >
      <RiftboundLiveMatchPage followSpectator={false} />
    </SimulatorRouteContextProvider>
  );
}

function ReplayFixture() {
  const [recording] = useState<ReplayPlaybackV1>(() => {
    const initialState = projectManualTable(createPopulatedFixtureState(), "p1");
    const publishedAt = "2026-11-10T12:00:00.000Z";
    const timestamp = Date.parse(publishedAt);
    return {
      schemaVersion: 1,
      publishedAt,
      trust: "player_authored_unverified",
      replay: {
        version: 3,
        gameType: "riftbound",
        matchId: match.matchId,
        gameId,
        seed: "17",
        participants: match.participants,
        initialState,
        checkpoints: [],
        steps: [
          {
            acceptedMove: {
              moveId: "concede",
              actorId: "p2",
              stateVersion: 1,
              turnNumber: 1,
              timestamp,
            },
            logs: [],
            patches: [
              {
                op: "add",
                path: "/terminal",
                value: { winnerId: "p1", reason: "concession", endedAt: timestamp },
              },
            ],
          },
        ],
        metadata: {
          createdAt: publishedAt,
          completedAt: publishedAt,
          totalMoves: 1,
          totalTurns: 1,
          winnerId: "p1",
          endReason: "concession",
        },
      },
    };
  });
  return <RiftboundReplayPage recording={recording} />;
}

export default function MatchPages() {
  const [params] = useSearchParams();
  switch (params.get("page")) {
    case "preparation":
      return <PreparationFixture landing={false} />;
    case "landing":
      return <PreparationFixture landing />;
    case "live":
      return <SpectatorFixture automated={false} />;
    case "automated":
      return <SpectatorFixture automated />;
    case "replay":
      return <ReplayFixture />;
    default:
      return <RiftboundHomePage />;
  }
}
