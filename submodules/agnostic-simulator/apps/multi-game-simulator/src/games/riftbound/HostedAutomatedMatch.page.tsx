import { matchReturnUrl } from "../../routes/match-return-url";
import { useHostedPresentation } from "./use-hosted-presentation";
import { ProjectedSpellFocus } from "./AutomatedSpellFocus";
import { useGameStateCorrection } from "../../simulator/correction/useGameStateCorrection";
import type { RiftboundCorrectionSession } from "./RiftboundCorrection";
import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Stack, Menu } from "@mantine/core";
import { EngineInteractionView, type InteractionSubmission } from "@tcg/protocol";
import { requestInteractionPreview } from "@tcg/gateway-client";
import {
  createLiveMatchSession,
  canEmitLiveMatchWriteFromHandle,
  describeLiveMatchWriteGate,
  LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
} from "@tcg/game-page-contract";
import {
  InteractionDraftProvider,
  InteractionDraftPrompt,
  useInteractionDraft,
  SimulatorRouteStatus,
  type InteractionPreviewHandler,
} from "@tcg/simulator-ui";
import {
  riftboundAutomatedViewerSchema,
  type RiftboundAutomatedViewer,
} from "@tcg/riftbound-server-adapter/automated-view-contract";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";
import { useSimulatorRoute } from "../../simulator/providers";
import { useMatchIntroReady } from "../../simulator/useMatchIntroReady";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { IconChevronDown, IconArrowRight } from "@tabler/icons-react";
import { RiftboundPrioritySettings } from "./RiftboundPrioritySettings";
import {
  RiftboundPriorityControls,
  type RiftboundPriorityProps,
} from "./RiftboundPriorityControls";
import { projectRiftboundHosted } from "./hosted-projection";

import { RiftboundOpponentStatus } from "./RiftboundOpponentStatus";
import { RiftboundOpeningHandOverlay } from "./RiftboundStandardOpening";
import { entityFor } from "./riftbound-entity";
import { m } from "../../i18n/messages";

type Gateway = ReturnType<typeof acquireRootGatewayHandle>;
function viewerForActor(raw: unknown, actorId: string | undefined) {
  const parsed = riftboundAutomatedViewerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const seated =
    actorId === parsed.data.actorIdsByPlayer.p1
      ? "p1"
      : actorId === parsed.data.actorIdsByPlayer.p2
        ? "p2"
        : undefined;
  if (
    (!actorId || seated) &&
    (["p1", "p2"] as const).some(
      (player) => player !== seated && parsed.data.game.players[player].hand !== undefined,
    )
  )
    return null;
  return parsed.data;
}

/** Rendering and draft transport only. Never constructs or advances a local game engine. */
export function RiftboundHostedAutomatedMatchPage({
  followSpectator = true,
}: { followSpectator?: boolean } = {}) {
  const route = useSimulatorRoute();
  const page = route.matchPageData;
  const gameId = page?.game.gameId;
  const actorId = page?.viewer.role === "player" ? page.viewer.actorId : undefined;
  const [state, setState] = useState<RiftboundAutomatedViewer | null>(() =>
    viewerForActor(page?.game.view, actorId),
  );
  const [interaction, setInteraction] = useState(() => {
    const value = EngineInteractionView.safeParse(page?.game.interactionView);
    return value.success &&
      state &&
      value.data.gameSlug === "riftbound" &&
      value.data.actorId === actorId &&
      value.data.stateVersion === state.stateVersion
      ? value.data
      : null;
  });
  const seatsRef = useRef(state?.actorIdsByPlayer);
  const versionRef = useRef(state?.stateVersion ?? 0);
  const resyncPendingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [connected, setConnected] = useState(false);
  const handleRef = useRef<Gateway | null>(null);
  const stateRef = useRef(state);
  const pendingRef = useRef(false);
  const bootstrapRef = useRef(page);
  bootstrapRef.current = page;
  stateRef.current = state;
  const nativePlayer =
    state && actorId === state.actorIdsByPlayer.p1
      ? "p1"
      : state && actorId === state.actorIdsByPlayer.p2
        ? "p2"
        : undefined;
  const board = useMemo(
    () => (state ? projectRiftboundHosted(state, nativePlayer ?? "p1") : null),
    [state, nativePlayer],
  );
  const presentation = useHostedPresentation(nativePlayer ?? "p1");
  const presentationRef = useRef(presentation);
  presentationRef.current = presentation;
  const correctionSession = useGameStateCorrection({
    gameSlug: "riftbound",
    gameId,
    viewerId: actorId,
    stateVersion: state?.stateVersion ?? 0,
    connected,
    onError: setError,
  });
  useMatchIntroReady(Boolean(route.error || (page && state)));
  useEffect(() => {
    const bootstrap = bootstrapRef.current;
    if (!bootstrap || !gameId || (!followSpectator && bootstrap.viewer.role === "spectator"))
      return;
    const handle = acquireRootGatewayHandle("riftbound");
    handleRef.current = handle;
    const clearPending = () => {
      pendingRef.current = false;
      setPending(false);
    };
    const accept = (
      event: "game_joined" | "state_sync" | "state_update",
      payload: {
        gameId: string;
        state?: unknown;
        stateVersion: number;
        interactionView?: unknown;
      },
    ) => {
      if (payload.gameId !== gameId) return;
      const previous = stateRef.current;
      // A matching join acknowledgement intentionally omits the duplicate HTTP projection.
      // It is not a state update.
      if (
        event === "game_joined" &&
        payload.state === undefined &&
        previous &&
        payload.stateVersion === previous.stateVersion &&
        (!actorId || Object.values(previous.actorIdsByPlayer).includes(actorId))
      )
        return;
      if (payload.state === undefined) {
        setInteraction(null);
        setError("Refreshing the current game state and action choices.");
        if (!resyncPendingRef.current) {
          resyncPendingRef.current = true;
          handle.emit("request_game_state_sync", { gameId });
        }
        return;
      }
      const parsed = riftboundAutomatedViewerSchema.safeParse(payload.state);
      if (
        !parsed.success ||
        parsed.data.stateVersion !== payload.stateVersion ||
        !viewerForActor(parsed.data, actorId)
      ) {
        setError("The server sent an unsupported game state. Reload the match.");
        setInteraction(null);
        return;
      }
      if (parsed.data.stateVersion < versionRef.current) return;
      if (
        seatsRef.current &&
        (seatsRef.current.p1 !== parsed.data.actorIdsByPlayer.p1 ||
          seatsRef.current.p2 !== parsed.data.actorIdsByPlayer.p2)
      ) {
        setError("The match seats changed. Reload the match.");
        setInteraction(null);
        return;
      }
      resyncPendingRef.current = false;
      versionRef.current = parsed.data.stateVersion;
      seatsRef.current = parsed.data.actorIdsByPlayer;
      setError(null);
      presentationRef.current.accept(previous, parsed.data, event);
      stateRef.current = parsed.data;
      setState(parsed.data);
      const projected = EngineInteractionView.safeParse(payload.interactionView);
      setInteraction(
        projected.success &&
          projected.data.gameSlug === "riftbound" &&
          projected.data.actorId === actorId &&
          projected.data.stateVersion === parsed.data.stateVersion
          ? projected.data
          : null,
      );
      clearPending();
    };
    const stops = [
      handle.subscribeState((connection) => {
        setConnected(connection.status === "connected" && connection.authenticated);
        if (!connection.authenticated) clearPending();
        if (connection.status !== "connected" || !connection.authenticated)
          presentationRef.current.reset();
      }),
      handle.on("game_joined", (payload) => accept("game_joined", payload)),
      handle.on("state_update", (payload) => accept("state_update", payload)),
      handle.on("state_sync", (payload) => accept("state_sync", payload)),
      handle.on("move_rejected", (payload) => {
        if (payload.gameId !== gameId) return;
        clearPending();
        setError(payload.reason ?? "The action was rejected. Refreshing the match.");
        handle.emit("request_game_state_sync", {
          gameId,
          stateVersion: stateRef.current?.stateVersion,
        });
      }),
      handle.on("submit_interaction:response", (payload) => {
        if (payload.status === "err") {
          clearPending();
          setError(payload.data.reason ?? "The action was rejected.");
          handle.emit("request_game_state_sync", { gameId });
        }
      }),
      handle.on("match_finalization_failed", (payload) => {
        if (payload.gameId !== gameId || payload.matchId !== bootstrap.match.matchId) return;
        clearPending();
        setError(
          "The game ended, but its result is not confirmed yet. Waiting for result confirmation.",
        );
      }),
    ];
    const session = createLiveMatchSession({
      handle,
      bootstrap,
      onGameEvent: () => {},
      buildHeartbeatPayload: () => ({
        game: {
          gameId,
          matchId: bootstrap.match.matchId,
          stateVersion: stateRef.current?.stateVersion ?? 0,
        },
      }),
      heartbeatIntervalMs: LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
      reportActivity: true,
    });
    session.start();
    return () => {
      stops.forEach((stop) => stop());
      session.stop();
      handle.release();
      if (handleRef.current === handle) handleRef.current = null;
    };
  }, [gameId, actorId, followSpectator]);
  const preview = useCallback<InteractionPreviewHandler>(
    (request, signal) => {
      const handle = handleRef.current;
      if (!handle || !gameId || !actorId || request.stateVersion !== stateRef.current?.stateVersion)
        return Promise.reject(new Error("Refresh the match before choosing an action."));
      return requestInteractionPreview(handle, gameId, request, { signal });
    },
    [gameId, actorId],
  );
  const submit = useCallback(
    (submission: InteractionSubmission) => {
      const bootstrap = bootstrapRef.current,
        handle = handleRef.current;
      if (
        correctionSession.enabled ||
        !bootstrap ||
        !gameId ||
        !actorId ||
        pendingRef.current ||
        submission.stateVersion !== stateRef.current?.stateVersion
      )
        return false;
      const gate = canEmitLiveMatchWriteFromHandle({
        handle,
        viewer: bootstrap.viewer,
        capabilities: bootstrap.capabilities,
        gameStatus: stateRef.current?.game.winner ? "completed" : bootstrap.game.status,
        bootstrapGameId: bootstrap.game.gameId,
        emitGameId: gameId,
      });
      if (!gate.ok) {
        setError(describeLiveMatchWriteGate(gate.reason).message);
        return false;
      }
      if (
        !handle ||
        interaction?.actorId !== actorId ||
        interaction.stateVersion !== submission.stateVersion
      )
        return false;
      pendingRef.current = true;
      setPending(true);
      setError(null);
      handle.emit("submit_interaction", {
        gameId,
        expectedVersion: submission.stateVersion,
        submission,
        correlationId: crypto.randomUUID(),
      });
      return true;
    },
    [gameId, actorId, interaction, correctionSession.enabled],
  );
  if (route.error) return <SimulatorRouteStatus title="Match unavailable" message={route.error} />;
  if (!page || !state || !board)
    return (
      <SimulatorRouteStatus
        title="Match unavailable"
        message="The automated game state could not be read."
        action={<Button onClick={() => window.location.reload()}>Reload match</Button>}
      />
    );
  if (page.game.authority !== "server")
    return (
      <SimulatorRouteStatus
        title="Match unavailable"
        message="This match requires the game server."
      />
    );
  if (actorId && !nativePlayer)
    return (
      <SimulatorRouteStatus
        title="Match unavailable"
        message="Your authenticated seat does not match this game."
      />
    );
  const canAct = Boolean(
    !correctionSession.enabled &&
    nativePlayer &&
    !error &&
    connected &&
    !pending &&
    page.viewer.permissions.act &&
    page.capabilities.actions &&
    interaction?.actorId === actorId &&
    interaction?.stateVersion === state.stateVersion,
  );
  const correction: RiftboundCorrectionSession | undefined = nativePlayer
    ? {
        playerValues: state.game.players,
        pending,
        enabled: correctionSession.enabled,
        proposal: correctionSession.proposal,
        incoming: correctionSession.proposal?.senderPlayerId !== actorId,
        disabled:
          !connected ||
          pending ||
          !!board.terminal ||
          !page.viewer.permissions.act ||
          !page.capabilities.actions,
        canRequest:
          state.correctionAvailable &&
          !!page.viewer.permissions.act &&
          !!page.capabilities.actions &&
          !board.terminal,
        request: correctionSession.request,
        exit: correctionSession.exit,
        accept: correctionSession.accept,
        decline: correctionSession.decline,
        execute: (command) => {
          if (pendingRef.current) return false;
          const sent = correctionSession.execute("manualCorrection", { command });
          if (sent) {
            pendingRef.current = true;
            setPending(true);
          }
          return sent;
        },
      }
    : undefined;
  const changePriority: RiftboundPriorityProps["onChange"] = (command) => {
    const id = command.mode
      ? `priority:${command.mode}`
      : command.holdNext !== undefined
        ? "priority:hold"
        : "priority:resources";
    const action = interaction?.actions.find((entry) => entry.id === id);
    if (interaction && action)
      submit({
        protocolVersion: interaction.protocolVersion,
        stateVersion: interaction.stateVersion,
        requestId: action.requestId,
        actionId: action.id,
        values: {},
      });
  };

  return (
    <>
      {board.terminal && (
        <RiftboundPostGameSummary
          key={gameId}
          state={board}
          viewerId={nativePlayer}
          names={Object.fromEntries(
            (["p1", "p2"] as const).map((id) => [
              id,
              page.match.participants.find((p) => p.id === state.actorIdsByPlayer[id])
                ?.displayName ?? id,
            ]),
          )}
          meta={<span>Game {page.game.gameNumber}</span>}
          status="Game finished. Waiting for result confirmation."
          actions={
            <Button component="a" href={matchReturnUrl("riftbound", window.location.search)}>
              {matchReturnUrl("riftbound", window.location.search).includes(
                "/matchmaking/tournaments/",
              )
                ? page.match.matchType === "league"
                  ? "Back to league"
                  : "Back to tournament"
                : "Back to matchmaking"}
            </Button>
          }
        />
      )}
      {presentation.overlay}
      <ProjectedSpellFocus
        effectsPending={presentation.effectsPending}
        pending={state.presentation?.pending}
        queued={state.presentation?.queued}
        board={board}
        viewer={nativePlayer ?? "p1"}
      />
      <RiftboundTabletop
        animateReadOnly={presentation.animate}
        captureTransitionRef={presentation.captureTransitionRef}
        feedbackCues={[]}
        decisionOwner={state.presentation?.decisionOwner}
        state={presentation.heldBoard ?? board}
        viewerId={nativePlayer ?? "p1"}
        spectating={!nativePlayer}
        readOnly
        correction={correction}
        pending={pending}
        conflict={error}
        onDismissConflict={() => setError(null)}
        defaultSidebarOpen={false}
        sessionKey={`riftbound:automated:${gameId}:${actorId ?? "spectator"}`}
        gameSettings={
          nativePlayer && state.game.priorityPreferences ? (
            <RiftboundPrioritySettings
              preferences={state.game.priorityPreferences}
              disabled={!canAct}
              onChange={changePriority}
            />
          ) : undefined
        }
        boardControls={
          <section
            className="riftbound-hosted-dock riftbound-decision-corner"
            aria-label="Match controls"
          >
            {interaction?.status === "waiting" && !state.game.winner ? (
              <RiftboundOpponentStatus
                detail={
                  state.game.phase === "mulligan"
                    ? m.your_opponent_is_choosing_their_opening_hand()
                    : undefined
                }
              />
            ) : (
              <div className="riftbound-hosted-context" role="status">
                <strong>
                  {state.game.winner
                    ? "Game finished"
                    : pending
                      ? "Submitting choice…"
                      : !nativePlayer
                        ? "Spectating"
                        : !canAct
                          ? "Match controls"
                          : "Your decision"}
                </strong>
                <span>{state.game.turn ? `Turn ${state.game.turn}` : m.opening_hand()}</span>
              </div>
            )}
            <Stack gap="sm">
              {nativePlayer && state.game.priorityPreferences && (
                <RiftboundPriorityControls
                  preferences={state.game.priorityPreferences}
                  disabled={!canAct}
                  onChange={changePriority}
                />
              )}
              {!connected && (followSpectator || actorId) && (
                <Alert>Connecting to the match…</Alert>
              )}
              {actorId && !interaction && <Alert>Waiting for the current action choices.</Alert>}
              {interaction && actorId && (
                <InteractionDraftProvider
                  key={`${gameId}:${actorId}`}
                  view={interaction}
                  onPreview={preview}
                  onSubmit={submit}
                  deferInitialSubmission={() => true}
                >
                  <HostedDecisionControls
                    openingBoard={
                      state.game.phase === "mulligan" && !state.game.winner ? board : undefined
                    }
                    view={interaction}
                    actorId={actorId}
                    disabled={!canAct}
                    submit={submit}
                  />
                </InteractionDraftProvider>
              )}
              {state.game.winner && (
                <Alert role="status">Game finished. Waiting for result confirmation.</Alert>
              )}
            </Stack>
          </section>
        }
      />
    </>
  );
}

export function HostedDecisionControls({
  openingBoard,
  view,
  actorId,
  disabled,
  submit,
}: {
  openingBoard?: ReturnType<typeof projectRiftboundHosted>;
  view: EngineInteractionView;
  actorId: string;
  disabled: boolean;
  submit: (submission: InteractionSubmission) => boolean;
}) {
  const draft = useInteractionDraft();
  const current = draft.view ?? view;
  const locked = disabled || Boolean(draft.previewPending) || Boolean(draft.previewError);
  const actions = current.actions.filter((action) => !action.id.startsWith("priority:"));
  const label = (action: (typeof actions)[number]) =>
    String(action.text.params?.label ?? action.id);
  const pass = actions.find((action) =>
    ["Pass priority", "Pass focus", "Pass focus · proceed to damage"].includes(label(action)),
  );
  const end = actions.find((action) => label(action) === "end Turn");
  const primary = pass ?? end ?? actions.find((action) => label(action) === "mulligan");
  const opening =
    openingBoard && view.actorId === actorId && !view.projectionFailure
      ? view.actions.find((action) => action.enabled && label(action) === "mulligan")
      : undefined;
  const input = opening?.inputs.find(
    (input) => input.kind === "entity-selection" && input.id === "cards",
  );
  const [closedRequest, setClosedRequest] = useState<string>();
  const showOpening = Boolean(opening && opening.requestId !== closedRequest);
  const { begin, actionId } = draft;
  useEffect(() => {
    if (showOpening && opening && input && !actionId && !disabled)
      begin(opening.id, { [input.id]: [] });
  }, [showOpening, opening, input, actionId, disabled, begin]);
  if (
    showOpening &&
    openingBoard &&
    opening &&
    input?.kind === "entity-selection" &&
    (!actionId || actionId === opening.id)
  ) {
    const cards = input.candidates.flatMap((candidate) => {
      const card = openingBoard.cards[candidate.entity.instanceId];
      return card && candidate.enabled !== false ? [entityFor(card, openingBoard)] : [];
    });
    const values = draft.values[input.id];
    const ids = Array.isArray(values)
      ? values.filter((id): id is string => typeof id === "string")
      : [];
    const mySeat = openingBoard.cards[cards[0]?.id ?? ""]?.ownerId;
    return (
      <RiftboundOpeningHandOverlay
        cards={cards}
        firstPlayer={
          openingBoard.turn.actorId === mySeat
            ? m.you_play_first_label()
            : m.your_opponent_plays_first()
        }
        disabled={locked || !actionId}
        selection={{ ids, change: (ids) => draft.change(input.id, ids) }}
        onClose={() => {
          setClosedRequest(opening.requestId);
          draft.cancel();
          draft.retryPreview();
        }}
        onConfirm={draft.submit}
        feedback={
          draft.previewError && (
            <Alert>
              {draft.previewError} <Button onClick={draft.retryPreview}>Retry choice</Button>
            </Alert>
          )
        }
      />
    );
  }
  const secondary = actions.filter(
    (action) => action !== primary && !["End turn", "end Turn"].includes(label(action)),
  );
  const displayLabel = (action: (typeof actions)[number]) => {
    const value = label(action);
    return (
      (
        {
          "end Turn": "End turn",
          mulligan: "Choose opening hand",
          play: "Play a card",
          activate: "Use an ability",
          rune: "Use a rune",
          move: "Move units",
          hide: "Hide a card",
          concede: "Concede game",
        } as Record<string, string>
      )[value] ?? value
    );
  };
  return (
    <Stack gap="sm" className="riftbound-hosted-decisions">
      {current.projectionFailure ? (
        <Alert>Actions are unavailable. Waiting for the game state.</Alert>
      ) : (
        <>
          {!draft.actionId && primary && (
            <Button
              className="riftbound-primary-action"
              rightSection={<IconArrowRight size={16} />}
              disabled={disabled || !primary.enabled}
              onClick={() => {
                if (opening && primary.id === opening.id) setClosedRequest(undefined);
                else draft.begin(primary.id);
              }}
            >
              {displayLabel(primary)}
            </Button>
          )}
          {!draft.actionId && secondary.length > 0 && (
            <Menu position="bottom-end" width={240} withinPortal shadow="md">
              <Menu.Target>
                <Button
                  variant="subtle"
                  color="gray"
                  fullWidth
                  rightSection={<IconChevronDown size={14} />}
                  disabled={disabled}
                >
                  Actions
                </Button>
              </Menu.Target>
              <Menu.Dropdown className="riftbound-hosted-actions-menu">
                <Menu.Label>Available actions</Menu.Label>
                {secondary.map((action) => (
                  <Menu.Item
                    key={action.id}
                    disabled={disabled || !action.enabled}
                    color={action.intent === "concede" ? "red" : undefined}
                    onClick={() => draft.begin(action.id)}
                  >
                    {displayLabel(action)}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </>
      )}
      {draft.previewError && (
        <Alert>
          {draft.previewError}
          <Button onClick={draft.retryPreview}>Retry choice</Button>
          <Button
            variant="subtle"
            onClick={() => {
              draft.cancel();
              draft.retryPreview();
            }}
          >
            Cancel choice
          </Button>
        </Alert>
      )}
      <InteractionDraftPrompt
        embedded
        view={{
          ...current,
          actions: current.actions.map((action) => ({
            ...action,
            text: {
              ...action.text,
              params: { ...action.text.params, label: displayLabel(action) },
            },
          })),
        }}
        viewerId={actorId}
        onSubmit={locked ? undefined : submit}
        instructionOnly={locked}
      />
    </Stack>
  );
}
