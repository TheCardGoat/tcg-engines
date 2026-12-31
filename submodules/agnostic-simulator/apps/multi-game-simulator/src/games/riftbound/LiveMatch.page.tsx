import { RiftboundPreparationPage } from "./RiftboundPreparation.page";
import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import { RiftboundHostedAutomatedMatchPage } from "./HostedAutomatedMatch.page";
import { Button } from "@mantine/core";
import { RiftboundRecoveryPrompt } from "./RiftboundRecoveryPrompt";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMatchIntroReady } from "../../simulator/useMatchIntroReady";
import type {
  ChatMessage as ProtocolChatMessage,
  ChatPresetKey,
  PendingProposal,
  GameEndedPayload,
} from "@tcg/protocol";
import { CHAT_PRESET_KEYS, CHAT_PRESETS } from "@tcg/simulator-runtime/chat";
import {
  ChatPanel,
  SimulatorRouteStatus,
  type ChatMessage as UiChatMessage,
} from "@tcg/simulator-ui";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";
import {
  createLiveMatchSession,
  describeLiveMatchServerFeedback,
  LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
} from "@tcg/game-page-contract";
import { useSimulatorRoute } from "../../simulator/providers";
import { useLiveMatchDocumentTitle } from "../../simulator/attention/useLiveMatchDocumentTitle";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { RiftboundOpeningGuide, isManualOpeningState } from "./RiftboundOpeningGuide";
import { matchReturnUrl } from "../../routes/match-return-url";
import { nextRiftboundGameHref } from "./navigation";
import { downloadHostedReplay, saveHostedReplayOnDevice } from "../../runtime/replayActions";
import {
  parseRiftboundClientSnapshotV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";

export function RiftboundLiveMatchPage({
  followSpectator = true,
}: { followSpectator?: boolean } = {}) {
  const route = useSimulatorRoute();
  if (route.session?.phase === "preparation")
    return <RiftboundPreparationPage session={route.session} />;
  const view = route.matchPageData?.game.view;
  if (view && typeof view === "object" && "executionProfile" in view)
    return (
      <RiftboundHostedAutomatedMatchPage
        followSpectator={followSpectator}
        key={`${route.matchPageData?.game.gameId}:${route.matchPageData?.viewer.role === "player" ? route.matchPageData.viewer.actorId : "spectator"}:${JSON.stringify(view.executionProfile)}`}
      />
    );
  return <RiftboundManualLiveMatchPage followSpectator={followSpectator} />;
}

function RiftboundManualLiveMatchPage({ followSpectator }: { followSpectator: boolean }) {
  const route = useSimulatorRoute();
  const page = route.matchPageData;
  const bootstrapRef = useRef(page);
  useEffect(() => {
    bootstrapRef.current = page;
  }, [page]);
  const snapshot = page?.game;
  const matchId = page?.match.matchId;
  const viewerId = useMemo(() => {
    return page?.viewer.role === "player" ? page.viewer.actorId : null;
  }, [page]);
  const initialState = parseRiftboundClientSnapshotV1(snapshot?.view)?.state ?? null;
  const [authoritative, setAuthoritative] = useState<RiftboundClientMatchStateV1 | null>(
    initialState,
  );
  const [display, setDisplay] = useState<RiftboundClientMatchStateV1 | null>(initialState);
  const openingSidebar = useRef<boolean | undefined>(undefined);
  if (openingSidebar.current === undefined && display && viewerId) {
    openingSidebar.current = isManualOpeningState(display, viewerId);
  }
  useMatchIntroReady(
    Boolean(
      route.error ||
      (page && snapshot && (!viewerId || snapshot.authority !== "server" || display)),
    ),
  );
  useLiveMatchDocumentTitle({
    game: "Riftbound",
    turn: null,
    priority: null,
    finished: Boolean(display?.terminal),
  });
  const [version, setVersion] = useState<number | null>(
    initialState ? (snapshot?.stateVersion ?? 0) : null,
  );
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);
  const [canUndo, setCanUndo] = useState(snapshot?.undoable === true);
  const [canUndoTurn, setCanUndoTurn] = useState(snapshot?.undoTurnAvailable === true);
  const [undoProposal, setUndoProposal] = useState<PendingProposal | null>(null);
  const recoveryRequestId = useRef<string | null>(null);
  const [nextGameId, setNextGameId] = useState<string>();
  const [endEvent, setEndEvent] = useState<GameEndedPayload>();
  useEffect(() => {
    if (!undoProposal) return;
    const deadline = undoProposal.deadline;
    const timeout = window.setTimeout(
      () => {
        setUndoProposal((current) => (current?.deadline === deadline ? null : current));
      },
      Math.max(0, deadline - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [undoProposal]);
  // Seed chat from the HTTP bootstrap (player sessions only) so a refresh
  // shows history immediately; the gateway `game_chat_history` reply remains
  // the authoritative hydration for spectators and reconnects.
  const [chatMessages, setChatMessages] = useState<ProtocolChatMessage[]>(() =>
    readChatMessages(page?.history.chatMessages ?? []),
  );
  const [freeTextEnabled, setFreeTextEnabled] = useState(page?.history.freeTextEnabled === true);
  const [replayStatus, setReplayStatus] = useState<string | null>(null);
  const authoritativeRef = useRef(authoritative);
  const versionRef = useRef(version);
  useEffect(() => {
    authoritativeRef.current = authoritative;
  }, [authoritative]);
  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  const acceptSnapshot = useCallback((state: unknown, nextVersion: number) => {
    const restored = parseRiftboundClientSnapshotV1(state)?.state;
    if (!restored) return;
    authoritativeRef.current = restored;
    versionRef.current = nextVersion;
    setAuthoritative(restored);
    setDisplay(restored);
    setVersion(nextVersion);
    setPending(false);
    // A rejection requests this snapshot immediately. Keep its explanation
    // visible until the player submits another action or recovery request.
  }, []);

  useEffect(() => {
    const bootstrap = bootstrapRef.current;
    if (
      !bootstrap ||
      !snapshot?.gameId ||
      !matchId ||
      (!followSpectator && bootstrap.viewer.role === "spectator")
    )
      return;
    const handle = acquireRootGatewayHandle("riftbound");
    const unsubscribers = [
      handle.on("game_joined", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        acceptSnapshot(payload.state, payload.stateVersion);
        setCanUndo(payload.undoable === true);
        setCanUndoTurn(payload.undoTurnAvailable === true);
        if (payload.pendingProposal?.actionType === "undo")
          setUndoProposal(payload.pendingProposal);
      }),
      handle.on("state_update", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        acceptSnapshot(payload.state, payload.stateVersion);
        setCanUndo(payload.undoable === true);
        setCanUndoTurn(payload.undoTurnAvailable === true);
      }),
      handle.on("state_sync", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        acceptSnapshot(payload.state, payload.stateVersion);
        setCanUndo(payload.undoable === true);
        setCanUndoTurn(payload.undoTurnAvailable === true);
      }),
      handle.on("move_rejected", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        setDisplay(authoritativeRef.current);
        setPending(false);
        setConflict(
          describeLiveMatchServerFeedback({
            code: payload.code,
            message: payload.reason ?? "The server rejected that action. Reloaded the table.",
            authority: "server",
          }).message,
        );
        handle.emit("request_game_state_sync", {
          gameId: snapshot.gameId,
          stateVersion: versionRef.current ?? undefined,
        });
      }),
      handle.on("proposal_received", (payload) => {
        if (payload.gameId === snapshot.gameId && payload.actionType === "undo")
          setUndoProposal({ ...payload, actionType: "undo" });
      }),
      handle.on("proposal_resolved", (payload) => {
        if (payload.gameId === snapshot.gameId && payload.actionType === "undo")
          setUndoProposal(null);
      }),
      handle.on("proposal_expired", (payload) => {
        if (payload.gameId === snapshot.gameId && payload.actionType === "undo")
          setUndoProposal(null);
      }),
      handle.on("error", (payload) => {
        // Proposal failures use the shared generic error event. Only consume
        // errors from a recovery command this page actually submitted.
        if (!payload.correlationId || payload.correlationId !== recoveryRequestId.current) return;
        recoveryRequestId.current = null;
        setConflict(payload.message);
      }),
      handle.on("proposal_send:response", (response) => {
        if (response.status === "err") setConflict(response.data.message);
        else if ("resolution" in response.data) setUndoProposal(null);
        else if (response.data.actionType === "undo")
          setUndoProposal({ ...response.data, actionType: "undo" });
      }),
      handle.on("proposal_accept:response", (response) => {
        if (response.status === "err") setConflict(response.data.message);
        else setUndoProposal(null);
      }),
      handle.on("proposal_decline:response", (response) => {
        if (response.status === "err") setConflict(response.data.message);
        else setUndoProposal(null);
      }),
      handle.on("game_ended", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        setEndEvent(payload);
        setNextGameId(payload.matchCompleted ? undefined : payload.nextGameId);
      }),
      handle.on("match_state", (payload) => {
        const currentGameId =
          typeof payload.currentGameId === "string" ? payload.currentGameId : null;
        if (
          payload.matchId !== matchId ||
          payload.status === "completed" ||
          !currentGameId ||
          currentGameId === snapshot.gameId
        )
          return;
        setNextGameId(currentGameId);
      }),
      handle.on("game_chat_history", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        setChatMessages(readChatMessages(payload.messages));
        setFreeTextEnabled(payload.freeTextEnabled);
      }),
      handle.on("chat_message", (payload) => {
        if (payload.gameId !== snapshot.gameId) return;
        const message = readChatMessage(payload.message);
        if (!message) return;
        if (message.kind === "system" && message.systemEvent === "free_text_chat_enabled") {
          setFreeTextEnabled(true);
        }
        setChatMessages((current) =>
          current.some((entry) => entry.id === message.id)
            ? current
            : current.concat(message).slice(-100),
        );
      }),
    ];
    const liveSession = createLiveMatchSession({
      handle,
      bootstrap,
      onGameEvent: () => {}, // Typed tabletop reducers above own Riftbound snapshots.
      buildHeartbeatPayload: () => ({
        game: { gameId: snapshot.gameId, matchId, stateVersion: versionRef.current ?? 0 },
      }),
      heartbeatIntervalMs: LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
      reportActivity: true,
    });
    liveSession.start();
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      liveSession.stop();
      handle.release();
    };
  }, [acceptSnapshot, followSpectator, matchId, snapshot?.gameId, snapshot?.status, viewerId]);

  const dispatch = useCallback(
    (action: RiftboundClientMatchActionV1) => {
      if (!snapshot?.gameId || !viewerId || pending) return;
      const base = authoritativeRef.current;
      if (!base) return;
      // A projected client cannot predict an unknown rune/deck identity. The server
      // still validates and applies the complete command; keep the prior view pending.
      let next = base;
      try {
        next = reduceRiftboundClientMatchStateV1(base, action);
      } catch {
        /* Await authoritative result. */
      }
      const expectedVersion = versionRef.current;
      const handle = acquireRootGatewayHandle("riftbound");
      setDisplay(next);
      setPending(true);
      setConflict(null);
      handle.emit("execute_move", {
        gameId: snapshot.gameId,
        expectedVersion: expectedVersion ?? 0,
        moveType: action.type,
        payload: { ...action },
        correlationId: action.actionId,
      });
      handle.release();
    },
    [pending, snapshot?.gameId, viewerId],
  );
  const sendUndo = (
    event: "proposal_send" | "proposal_accept" | "proposal_decline",
    undoScope: "last_move" | "turn_start" | "forward" = "last_move",
  ) => {
    if (!snapshot?.gameId || !viewerId) return;
    const handle = acquireRootGatewayHandle("riftbound");
    const correlationId = crypto.randomUUID();
    recoveryRequestId.current = correlationId;
    setConflict(null);
    handle.emit(event, {
      correlationId,
      gameId: snapshot.gameId,
      actionType: "undo",
      ...(event === "proposal_send" ? { undoScope } : {}),
    });
    handle.release();
  };

  if (route.error)
    return (
      <SimulatorRouteStatus
        title="Match unavailable"
        message={route.error}
        action={<Button onClick={() => window.location.reload()}>Retry loading match</Button>}
      />
    );
  if (!page || !snapshot)
    return (
      <SimulatorRouteStatus
        title="Loading Riftbound match"
        message="Fetching the private match context."
      />
    );
  if (snapshot.authority !== "server")
    return (
      <SimulatorRouteStatus
        title="Invalid match authority"
        message="Riftbound matches must use the hosted tabletop."
      />
    );
  if (!display)
    return (
      <SimulatorRouteStatus title="Initializing table" message="Waiting for the hosted table." />
    );
  const matchFinished = endEvent?.matchCompleted || page.match.status === "completed";
  if (page.viewer.role === "spectator" || !viewerId)
    return (
      <RiftboundTabletop
        state={display}
        viewerId={display.players[0]}
        readOnly
        readOnlyLabel="Spectating · read only"
        animateReadOnly
        defaultSidebarOpen={false}
        sessionKey={`riftbound:spectator:${snapshot.gameId}`}
        boardControls={
          <div className="riftbound-match-actions">
            <span>
              {matchFinished ? "Match finished" : display.terminal ? "Game finished" : "Spectating"}
            </span>
            {nextGameId && !matchFinished && (
              <Button
                component="a"
                href={nextRiftboundGameHref(window.location.href, page.match.matchId, nextGameId)}
              >
                Next game
              </Button>
            )}
            <Button component="a" href={matchReturnUrl("riftbound", window.location.search)}>
              {matchReturnUrl("riftbound", window.location.search).includes(
                "/matchmaking/tournaments/",
              )
                ? page.match.matchType === "league"
                  ? "Back to league"
                  : "Back to tournament"
                : "Back to matchmaking"}
            </Button>
          </div>
        }
      />
    );
  const sendPreset = (presetKey: string) => {
    const handle = acquireRootGatewayHandle("riftbound");
    handle.emit("send_chat_message", {
      gameId: snapshot.gameId,
      presetKey: presetKey as ChatPresetKey,
    });
    handle.release();
  };
  const sendText = (text: string) => {
    const handle = acquireRootGatewayHandle("riftbound");
    handle.emit("send_free_text_chat_message", { gameId: snapshot.gameId, text });
    handle.release();
  };
  const terminal = authoritative?.terminal;
  const matchScores =
    endEvent?.player1Score !== undefined && endEvent.player2Score !== undefined
      ? Object.fromEntries(
          page.match.participants.map((p) => [
            p.id,
            p.seat === 1 ? endEvent.player1Score! : endEvent.player2Score!,
          ]),
        )
      : page.match.scores;
  const matchWinner =
    page.match.winnerId ??
    (matchScores
      ? page.match.participants.find((p) =>
          page.match.participants.every(
            (other) => other.id === p.id || matchScores[p.id] > matchScores[other.id],
          ),
        )?.id
      : undefined);
  return (
    <>
      <RiftboundTabletop
        recoveryPrompt={
          undoProposal && (
            <RiftboundRecoveryPrompt
              senderId={undoProposal.senderPlayerId}
              viewerId={viewerId}
              scope={undoProposal.undoScope ?? "last_move"}
              onRespond={(response) =>
                sendUndo(response === "approve" ? "proposal_accept" : "proposal_decline")
              }
            />
          )
        }
        defaultSidebarOpen={openingSidebar.current ?? false}
        sessionKey={`riftbound:live:${snapshot.gameId}:${viewerId}`}
        state={display}
        viewerId={viewerId}
        pending={pending}
        conflict={conflict}
        onDismissConflict={() => setConflict(null)}
        onAction={dispatch}
        onRecover={(direction) => {
          sendUndo("proposal_send", direction === "forward" ? "forward" : "last_move");
        }}
        openingControls={
          <RiftboundOpeningGuide
            key={`${snapshot.gameId}:${viewerId}`}
            state={display}
            viewerId={viewerId}
            disabled={pending}
            dispatch={(action) =>
              dispatch({
                ...action,
                actorId: viewerId,
                actionId: crypto.randomUUID(),
                at: Date.now(),
              })
            }
          />
        }
        sidebarExtra={
          <>
            <div className="riftbound-match-actions">
              <button
                type="button"
                disabled={pending || Boolean(display.terminal)}
                onClick={() =>
                  dispatch({
                    type: "start_turn",
                    actorId: viewerId,
                    actionId: crypto.randomUUID(),
                    at: Date.now(),
                  })
                }
              >
                Start turn
              </button>
              <button
                type="button"
                disabled={pending || !canUndo || Boolean(undoProposal)}
                onClick={() => sendUndo("proposal_send")}
              >
                Undo
              </button>
              <button
                type="button"
                disabled={pending || !canUndoTurn || Boolean(undoProposal)}
                onClick={() => sendUndo("proposal_send", "turn_start")}
              >
                Undo turn
              </button>
            </div>
            <ChatPanel
              messages={chatMessages.map((message) => toUiChatMessage(message, viewerId))}
              presets={CHAT_PRESET_KEYS.map((id) => ({ id, label: CHAT_PRESETS[id] }))}
              freeTextEnabled={freeTextEnabled}
              onSendPreset={sendPreset}
              onSendText={sendText}
              compact
            />
          </>
        }
        replayControls={
          display.terminal ? (
            <div className="riftbound-match-actions">
              <a href={`/riftbound/simulator/replay/${encodeURIComponent(snapshot.gameId)}`}>
                Watch replay
              </a>
              <button
                type="button"
                onClick={() => {
                  void saveHostedReplayOnDevice("riftbound", snapshot.gameId).then(
                    () =>
                      setReplayStatus("Saved on this device. Browser storage has no set expiry."),
                    () =>
                      setReplayStatus(
                        "Could not save in browser storage. Download is still available.",
                      ),
                  );
                }}
              >
                Save on this device
              </button>
              <button
                type="button"
                onClick={() => {
                  void downloadHostedReplay("riftbound", snapshot.gameId).catch(() =>
                    setReplayStatus("Replay download failed."),
                  );
                }}
              >
                Download replay
              </button>
              {replayStatus ? <span role="status">{replayStatus}</span> : null}
            </div>
          ) : undefined
        }
      />
      {terminal && authoritative && (
        <RiftboundPostGameSummary
          key={snapshot.gameId}
          state={authoritative}
          viewerId={viewerId}
          names={Object.fromEntries(page.match.participants.map((p) => [p.id, p.displayName]))}
          ready={!pending}
          matchResult={
            matchFinished && matchScores
              ? { winnerId: matchWinner, scores: matchScores }
              : undefined
          }
          meta={
            <>
              <span>Game {snapshot.gameNumber}</span>
              {matchScores && (
                <span>
                  Series {page.match.participants.map((p) => matchScores[p.id] ?? 0).join("–")}
                </span>
              )}
            </>
          }
          actions={
            <>
              {nextGameId && (
                <Button
                  onClick={() => {
                    window.location.href = nextRiftboundGameHref(
                      window.location.href,
                      page.match.matchId,
                      nextGameId,
                    );
                  }}
                >
                  Next game
                </Button>
              )}
              {page.viewer.permissions.viewReplay && (
                <Button
                  component="a"
                  variant="default"
                  href={`/riftbound/simulator/replay/${encodeURIComponent(snapshot.gameId)}`}
                >
                  Watch replay
                </Button>
              )}
              <Button component="a" href={matchReturnUrl("riftbound", window.location.search)}>
                {matchReturnUrl("riftbound", window.location.search).includes(
                  "/matchmaking/tournaments/",
                )
                  ? page.match.matchType === "league"
                    ? "Back to league"
                    : "Back to tournament"
                  : "Back to matchmaking"}
              </Button>
            </>
          }
        />
      )}
    </>
  );
}

function readChatMessages(value: unknown[]): ProtocolChatMessage[] {
  return value.flatMap((entry) => {
    const message = readChatMessage(entry);
    return message ? [message] : [];
  });
}

function readChatMessage(value: unknown): ProtocolChatMessage | null {
  if (!value || typeof value !== "object") return null;
  const message = value as Partial<ProtocolChatMessage>;
  if (
    typeof message.id !== "string" ||
    typeof message.senderPlayerId !== "string" ||
    typeof message.createdAt !== "string" ||
    (message.kind !== "preset" && message.kind !== "text" && message.kind !== "system")
  ) {
    return null;
  }
  return message as ProtocolChatMessage;
}

function toUiChatMessage(message: ProtocolChatMessage, viewerId: string): UiChatMessage {
  const senderSide =
    message.kind === "system"
      ? "system"
      : message.senderPlayerId === viewerId
        ? "player"
        : "opponent";
  const text =
    message.kind === "preset"
      ? CHAT_PRESETS[message.presetKey]
      : message.kind === "text"
        ? message.text
        : message.systemEvent.replaceAll("_", " ");
  return {
    id: message.id,
    senderSide,
    senderLabel: senderSide === "system" ? "System" : senderSide === "player" ? "You" : "Rival",
    text,
    timestamp: message.createdAt,
  };
}
