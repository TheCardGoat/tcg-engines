import { Badge, Text } from "@mantine/core";
import {
  createLiveMatchSession,
  canEmitLiveMatchWriteFromHandle,
  LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
  type LiveMatchBootstrapV1,
  type LiveMatchSessionState,
} from "@tcg/game-page-contract";
import {
  RawGatewayMatchStateMessageSchema,
  RawGatewayGameEndedMessageSchema,
  INTERACTION_PROTOCOL_VERSION,
  DropEligibilitySchema,
  type DropEligibility,
  type InteractionSubmission,
} from "@tcg/protocol";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { SimulatorLiveChatProvider } from "../../simulator/providers/live-chat-context";
import { useGameStateCorrection } from "../../simulator/correction/useGameStateCorrection";
import { LiveMatchChatPanel } from "../../simulator/chat/LiveMatchChatPanel";
import { useLoaderData } from "react-router";
import { SavedPractice, SavedPracticeResult } from "./SavedPractice";
import type { resumeQuickPractice } from "./quick-practice.server";
import { FinishedGame } from "./FinishedGame";
import { lorcanaPublicLog, mergeHostedLogs } from "./public-log";
import { MatchClocks, MatchTools, type SeatPresence } from "./MatchTools";
import { useEffect, useMemo, useRef, useState } from "react";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";
import { resolveHostedInteraction } from "../../simulator/hosted-interaction";
import { useSimulatorRoute } from "../../simulator/providers";
import { useMatchIntroReady } from "../../simulator/useMatchIntroReady";
import { projectHostedTable, filtered, record } from "./hosted-table";
import { LorcanaTabletop } from "./LorcanaTabletop";

export default function LiveMatchPage() {
  const route = useSimulatorRoute();
  const { savedPractice } = useLoaderData<{
    savedPractice?: Awaited<ReturnType<typeof resumeQuickPractice>>["session"]["deckConfig"];
  }>();
  const bootstrap = route.matchPageData;
  useMatchIntroReady(true);
  const speakers = useMemo(
    () => new Map(bootstrap?.match.participants.map((p) => [p.id, p.displayName])),
    [bootstrap?.match.participants],
  );
  if (!bootstrap && route.routeKind === "match-landing")
    return (
      <SimulatorRouteStatus title="No current game" message="This match has no game to open." />
    );
  if (!bootstrap)
    return (
      <SimulatorRouteStatus
        title={route.session?.phase === "cancelled" ? "Match cancelled" : "Opening Lorcana match"}
        message={route.error ?? "Waiting for the game server."}
      />
    );
  const viewer = bootstrap.viewer;
  if (
    bootstrap.game.status === "completed" &&
    bootstrap.game.authority === "client" &&
    bootstrap.match.matchType === "practice_vs_bot"
  )
    return <SavedPracticeResult bootstrap={bootstrap} />;
  const saved =
    bootstrap.game.authority === "client" &&
    bootstrap.game.status === "in_progress" &&
    bootstrap.match.matchType === "practice_vs_bot" &&
    viewer.role === "player";
  const board = saved ? (
    <SavedPractice key={bootstrap.game.gameId} bootstrap={bootstrap} settings={savedPractice} />
  ) : (
    <HostedBoard
      key={JSON.stringify([
        bootstrap.game.gameId,
        viewer.role,
        viewer.role === "player" ? viewer.actorId : viewer.spectatorId,
      ])}
      bootstrap={bootstrap}
    />
  );
  return viewer.role === "spectator" || (viewer.permissions.chat && bootstrap.capabilities.chat) ? (
    <SimulatorLiveChatProvider
      gameSlug="lorcana"
      gameId={bootstrap.game.gameId}
      viewerId={viewer.role === "player" ? viewer.actorId : viewer.spectatorId}
      speakers={speakers}
      initialMessages={bootstrap.history.chatMessages}
      initialFreeTextEnabled={bootstrap.history.freeTextEnabled}
    >
      {board}
    </SimulatorLiveChatProvider>
  ) : (
    board
  );
}

function HostedBoard({ bootstrap }: { bootstrap: LiveMatchBootstrapV1 }) {
  const { game, viewer } = bootstrap;
  const [match, setMatch] = useState(bootstrap.match);
  const resultBootstrap = { ...bootstrap, match };
  const actor = viewer.role === "player" ? viewer.actorId : null;
  const [frame, setFrame] = useState(() => ({
    state: game.view,
    silent: true,
    version: game.stateVersion,
    interaction: game.interactionView,
    resources: game.resources,
  }));
  const [history, setHistory] = useState(() =>
    mergeHostedLogs(new Map(), bootstrap.history.engineLogs),
  );
  const [undo, setUndo] = useState({ move: !!game.undoable, turn: !!game.undoTurnAvailable });
  const version = useRef(frame.version);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [retryCommand, setRetryCommand] = useState<string>();
  const pending = useRef<string | null>(null);
  const handleRef = useRef<ReturnType<typeof acquireRootGatewayHandle> | null>(null);
  const initial = useRef(bootstrap);
  const table = useMemo(() => {
    return projectHostedTable(frame.state, frame.resources, actor, match.participants);
  }, [frame.state, frame.resources, actor, match.participants]);
  const [serverOffset, setServerOffset] = useState(0);
  const [seats, setSeats] = useState<{ key: string; reported: SeatPresence[] }>({
    key: "",
    reported: [],
  });
  const [serverEnded, setServerEnded] = useState(false);
  const [dropEligibility, setDropEligibility] = useState<DropEligibility | null>(
    bootstrap.dropEligibility ?? null,
  );
  // Skip and drop replies carry no command correlation. The next gateway error answers them.
  const recovering = useRef(false);
  const ended = serverEnded || game.status === "completed" || table?.board.status === "finished";
  const correction = useGameStateCorrection({
    gameSlug: "lorcana",
    gameId: game.gameId,
    viewerId:
      viewer.role === "player" && viewer.permissions.propose && bootstrap.capabilities.proposals
        ? viewer.actorId
        : undefined,
    connected: joined && !ended,
    stateVersion: frame.version,
    includeChatAndUndo: true,
    onError: setError,
  });
  const resolution = resolveHostedInteraction({
    terminal: ended,
    viewerId: actor,
    version: frame.version,
    interaction: frame.interaction,
  });
  const sessionRef = useRef<ReturnType<typeof createLiveMatchSession> | null>(null);
  useEffect(() => {
    if (game.stateVersion <= version.current || !filtered(game.view)) return;
    version.current = game.stateVersion;
    setFrame((prev) => ({
      state: game.view,
      silent: true,
      version: game.stateVersion,
      interaction: game.interactionView,
      resources: game.resources ?? prev.resources,
    }));
    pending.current = null;
    setSending(false);
  }, [game]);
  useEffect(() => {
    if (!initial.current.realtime || initial.current.game.status === "completed") return;
    const gameId = initial.current.game.gameId;
    const handle = acquireRootGatewayHandle("lorcana");
    handleRef.current = handle;
    const clearPending = () => {
      pending.current = null;
      recovering.current = false;
      setSending(false);
    };
    const releaseForRetry = () => {
      if (pending.current) setRetryCommand(pending.current);
      clearPending();
    };
    const session = createLiveMatchSession({
      handle,
      bootstrap: initial.current,
      buildHeartbeatPayload: () => ({
        game: { gameId, matchId: initial.current.match.matchId, stateVersion: version.current },
      }),
      heartbeatIntervalMs: LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
      reportActivity: true,
      onGameEvent(event, payload) {
        if (!record(payload)) return;
        const eligibility = DropEligibilitySchema.safeParse(payload.dropEligibility);
        if (
          (event === "game_joined" || event === "drop_eligibility") &&
          payload.gameId === gameId &&
          eligibility.success
        )
          setDropEligibility(eligibility.data);
        const commandError =
          event === "error" ||
          event === "gateway_error" ||
          (event === "submit_interaction:response" && payload.status === "err");
        if (commandError) {
          if (recovering.current) {
            recovering.current = false;
            setError(typeof payload.message === "string" ? payload.message : "Action rejected.");
            return;
          }
          if (!pending.current || payload.correlationId !== pending.current) return;
          releaseForRetry();
          const reason = record(payload.data) ? payload.data.reason : undefined;
          setError(
            typeof payload.message === "string"
              ? payload.message
              : typeof reason === "string"
                ? reason
                : "Action rejected.",
          );
          session.requestStateSyncIfDue(0);
          return;
        }
        if (event === "match_state" && payload.matchId === initial.current.match.matchId) {
          const state = RawGatewayMatchStateMessageSchema.safeParse({ ...payload, type: event });
          if (state.success) {
            const update = state.data;
            setMatch((previous) => ({
              ...previous,
              status: update.status,
              gameIds: update.gameIds,
              currentGameId: update.currentGameId,
              winnerId: update.winnerId,
              scores: Object.fromEntries(
                previous.participants.map((p) => [
                  p.id,
                  p.seat === 1 ? update.player1Score : update.player2Score,
                ]),
              ),
            }));
            // A series can also be abandoned between games, without a game_ended for this board.
            if (
              update.status === "completed" ||
              update.status === "abandoned" ||
              (update.currentGameId && update.currentGameId !== gameId)
            )
              setServerEnded(true);
          }
          return;
        }
        if (payload.gameId !== gameId) return;
        if (event === "match_finalization_failed") {
          clearPending();
          setError(
            "The game ended, but its result is not confirmed yet. Waiting for result confirmation.",
          );
          return;
        }
        if (
          ["game_recent_history", "state_update", "move_accepted", "state_sync"].includes(event) &&
          Array.isArray(payload.engineLogs)
        ) {
          const records = payload.engineLogs;
          setHistory((previous) => mergeHostedLogs(previous, records));
        }
        if (event === "game_ended") {
          setServerEnded(true);
          const ended = RawGatewayGameEndedMessageSchema.safeParse({ ...payload, type: event });
          if (ended.success) {
            const update = ended.data;
            setMatch((previous) => ({
              ...previous,
              status: update.matchCompleted ? "completed" : (update.matchStatus ?? previous.status),
              winnerId: update.matchCompleted
                ? (update.winnerId ?? previous.winnerId)
                : previous.winnerId,
              currentGameId: update.nextGameId ?? previous.currentGameId,
              gameIds: update.nextGameId
                ? [...new Set([...previous.gameIds, update.nextGameId])]
                : previous.gameIds,
              scores: Object.fromEntries(
                previous.participants.map((p) => [
                  p.id,
                  (p.seat === 1 ? update.player1Score : update.player2Score) ??
                    previous.scores?.[p.id] ??
                    0,
                ]),
              ),
            }));
          }
          clearPending();
          return;
        }
        if (event === "game_joined" && payload.role !== initial.current.viewer.role) return;
        if (event === "move_rejected") {
          if (payload.correlationId && payload.correlationId !== pending.current) return;
          releaseForRetry();
          setError(typeof payload.reason === "string" ? payload.reason : "Action rejected.");
          // Some guard rejections echo the client's own version, so the board cannot tell
          // from the reply whether it is behind. The catch-up sync is cheap and always safe.
          session.requestStateSyncIfDue(0);
          return;
        }
        if (!["game_joined", "state_sync", "state_update", "move_accepted"].includes(event)) return;
        if (typeof payload.stateVersion !== "number" || payload.stateVersion < version.current)
          return;
        const sameVersion = payload.stateVersion === version.current;
        setUndo((prev) => ({
          move: typeof payload.undoable === "boolean" ? payload.undoable : prev.move && sameVersion,
          turn:
            typeof payload.undoTurnAvailable === "boolean"
              ? payload.undoTurnAvailable
              : prev.turn && sameVersion,
        }));
        if (!filtered(payload.state)) {
          if (payload.stateVersion > version.current) session.requestStateSyncIfDue(0);
          return;
        }
        const nextVersion = payload.stateVersion;
        version.current = nextVersion;
        setFrame((prev) => ({
          state: payload.state,
          silent: event === "state_sync" || event === "game_joined",
          version: nextVersion,
          interaction:
            payload.interactionView ??
            (prev.version === nextVersion ? prev.interaction : undefined),
          resources: payload.resources ?? payload.cardsMaps ?? prev.resources,
        }));
        clearPending();
      },
    });
    const offClock = handle.onHeartbeatAck(({ serverTime, clientSentAt }) => {
      const now = Date.now();
      const midpoint =
        clientSentAt !== undefined && clientSentAt <= now ? (clientSentAt + now) / 2 : now;
      const offset = Date.parse(serverTime) - midpoint;
      if (Number.isFinite(offset)) setServerOffset(offset);
    });
    sessionRef.current = session;
    const off = session.subscribeState((connection) => {
      const ready =
        connection.joined &&
        connection.joinedRole === initial.current.viewer.role &&
        connection.authenticated &&
        connection.status === "connected";
      setJoined(ready);
      if (!ready) releaseForRetry();
      trackPresence(connection);
    });
    session.start();
    return () => {
      offClock();
      off();
      session.stop();
      handle.release();
      handleRef.current = null;
      sessionRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (joined && (!table || resolution.kind === "resync"))
      sessionRef.current?.requestStateSyncIfDue(0);
  }, [joined, table, resolution.kind]);
  function canWrite(
    handle: ReturnType<typeof acquireRootGatewayHandle> | null,
  ): handle is NonNullable<ReturnType<typeof acquireRootGatewayHandle>> {
    return (
      !!handle &&
      joined &&
      !ended &&
      !!viewer.permissions.act &&
      !!bootstrap.capabilities.actions &&
      canEmitLiveMatchWriteFromHandle({
        handle,
        viewer,
        capabilities: bootstrap.capabilities,
        gameStatus: game.status,
        bootstrapGameId: game.gameId,
        emitGameId: game.gameId,
      }).ok
    );
  }
  function submit(submission: InteractionSubmission) {
    const handle = handleRef.current;
    if (
      !canWrite(handle) ||
      pending.current ||
      correction.enabled ||
      resolution.kind !== "ready" ||
      submission.stateVersion !== version.current
    )
      return false;
    const correlationId = crypto.randomUUID();
    pending.current = correlationId;
    setError("");
    setSending(true);
    handle.emit("submit_interaction", {
      gameId: game.gameId,
      expectedVersion: submission.stateVersion,
      submission,
      correlationId,
    });
    return true;
  }
  function recover(kind: "skip_opponent_turn" | "drop_player") {
    const handle = handleRef.current;
    if (!canWrite(handle) || recovering.current) return;
    recovering.current = true;
    setError("");
    handle.emit(kind, { gameId: game.gameId });
  }
  /** The session reports every ping, but seat status changes rarely. Render only on a change. */
  function trackPresence(connection: LiveMatchSessionState) {
    const key = JSON.stringify([connection.presence, connection.activity]);
    setSeats((current) =>
      current.key === key
        ? current
        : {
            key,
            reported: connection.presence.flatMap((player) =>
              typeof player.playerId === "string"
                ? [
                    {
                      playerId: player.playerId,
                      // A seat whose presence is still being checked reads as present.
                      connection:
                        player.status === "disconnected" || player.status === "reconnecting"
                          ? player.status
                          : "connected",
                      away:
                        connection.activity.find((entry) => entry.playerId === player.playerId)
                          ?.isAfk ?? null,
                    },
                  ]
                : [],
            ),
          },
    );
  }
  if (!table && ended) return <FinishedGame key={game.gameId} bootstrap={resultBootstrap} />;
  if (!table)
    return (
      <SimulatorRouteStatus
        title="Loading Lorcana board"
        message={error || "Waiting for the server’s game state."}
      />
    );
  const status = ended ? "Game over" : !joined ? "Connecting" : !actor ? "Spectating" : "Connected";
  return (
    <LorcanaTabletop
      board={table.result}
      silent={frame.silent}
      entries={lorcanaPublicLog([...history.values()].flat(), table.result)}
      view={
        resolution.view ?? {
          protocolVersion: INTERACTION_PROTOCOL_VERSION,
          gameSlug: "lorcana",
          stateVersion: frame.version,
          actorId: actor ?? "spectator",
          status: ended ? "game-over" : "waiting",
          actions: [],
        }
      }
      disabled={
        resolution.kind !== "ready" ||
        !joined ||
        sending ||
        correction.enabled ||
        !viewer.permissions.act ||
        !bootstrap.capabilities.actions
      }
      submit={submit}
      submissionResetKey={retryCommand}
      controls={
        <Badge variant="light" role="status">
          {status}
        </Badge>
      }
    >
      <MatchClocks
        serverOffset={serverOffset}
        timer={table.board.timerView}
        table={table.result}
        // A player's own away state is no news to them.
        presence={seats.reported.filter((seat) => seat.playerId !== actor)}
        recovery={
          actor
            ? {
                actor,
                disabled:
                  !joined ||
                  sending ||
                  correction.enabled ||
                  !viewer.permissions.act ||
                  !bootstrap.capabilities.actions,
                eligibility: ended ? null : dropEligibility,
                onSkip: () => recover("skip_opponent_turn"),
                onDrop: () => recover("drop_player"),
              }
            : undefined
        }
      />
      {viewer.role === "spectator" && (
        <details>
          <summary>Match chat</summary>
          <LiveMatchChatPanel canSend={false} readOnly />
        </details>
      )}
      {actor && !ended && (
        <MatchTools
          session={correction}
          actor={actor}
          table={table.result}
          connected={joined}
          chat={viewer.permissions.chat && bootstrap.capabilities.chat}
          propose={viewer.permissions.propose && bootstrap.capabilities.proposals}
          manual={viewer.permissions.useManualControls && bootstrap.capabilities.manualControls}
          undo={undo.move}
          undoTurn={undo.turn}
        />
      )}
      {error && <Text role="alert">{error}</Text>}
      {ended && (
        <FinishedGame
          key={game.gameId}
          bootstrap={resultBootstrap}
          gameWinner={table.board.winner}
        />
      )}
    </LorcanaTabletop>
  );
}
