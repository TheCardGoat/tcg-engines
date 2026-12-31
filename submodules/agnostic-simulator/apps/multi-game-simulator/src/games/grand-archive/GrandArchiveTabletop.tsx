import type { InteractionSubmission } from "@tcg/protocol";
import type { SimulatorSeat } from "@tcg/simulator-contract";
import { grandArchivePlayerLabel } from "./player-label";
import {
  type InteractionPreviewHandler,
  LandscapeNotice,
  isolateModal,
  SimulatorMatchSidebar,
  SimulatorViewportShell,
  type SimulatorActivityTab,
  type SimulatorMatchAutomation,
  type SimulatorMatchActivity,
  type SimulatorMatchParticipant,
} from "@tcg/simulator-ui";
import { Button, Tooltip } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { Flag, Menu } from "lucide-react";
import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { PresentationSettingsProvider } from "@tcg/simulator-presentation/settings";
import {
  GrandArchivePresentationControls,
  GrandArchivePresentationFeedback,
} from "./GrandArchivePresentation";

import "./grand-archive.css";
import "./grand-archive-landscape.css";
import {
  type GrandArchiveHarnessFixture,
  withGrandArchiveAttackControls,
} from "./fixtureProjection";
import { createGrandArchiveSidebarActivity } from "./GrandArchiveSidebarActivity";
import { useGrandArchiveDialogFocus } from "./dialog-focus";
import { GrandArchiveBoard } from "./GrandArchiveBoard";
import {
  GrandArchiveInteractionLayer,
  useGrandArchiveInteractionWorkspace,
} from "./GrandArchiveInteractionLayer";

interface GrandArchiveTabletopProps {
  readonly onPreviewProtocolInteraction?: InteractionPreviewHandler;
  readonly onSubmitProtocolInteraction?: (submission: InteractionSubmission) => boolean;
  readonly fixture: GrandArchiveHarnessFixture;
  readonly fixtures?: readonly GrandArchiveHarnessFixture[];
  readonly onSelectFixture?: (fixtureId: string) => void;
  readonly automation?: SimulatorMatchAutomation;
  readonly chat?: ReactNode;
  readonly historyAccessory?: ReactNode;
  readonly errorMessage?: string;
  readonly canUndo?: boolean;
  readonly canUndoTurn?: boolean;
  readonly canConcede?: boolean;
  readonly onUndo?: () => void;
  readonly onUndoTurn?: () => void;
  readonly confirmConcede?: boolean;
  readonly feedbackResetKey?: string | number;
}

function GrandArchiveSidebar({
  fixture,
  activity,
  automation,
  canUndoTurn,
  canConcede = true,
  onUndoTurn,
  onBeginAction,
}: {
  readonly fixture: GrandArchiveHarnessFixture;
  readonly activity: SimulatorMatchActivity;
  readonly automation?: SimulatorMatchAutomation;
  readonly canUndoTurn?: boolean;
  readonly canConcede?: boolean;
  readonly onUndoTurn?: () => void;
  readonly onBeginAction?: (actionId: string) => void;
}) {
  const workspace = useGrandArchiveInteractionWorkspace();
  const opponentSeat = fixture.table.seats.find((seat) => seat.perspective === "top");
  const selfSeat = fixture.table.seats.find((seat) => seat.perspective === "bottom");
  if (!opponentSeat || !selfSeat) {
    throw new Error("Grand Archive sidebar requires opposed player seats.");
  }

  const concedeInteraction = fixture.interactions.find(
    (interaction) =>
      interaction.input.kind === "action" && interaction.movePreview.command === "concede",
  );

  const concedeReason = workspace.active
    ? "Finish or cancel the current action before conceding."
    : !onBeginAction || !canConcede || !concedeInteraction
      ? "Concede is unavailable in this match."
      : undefined;

  return (
    <SimulatorMatchSidebar
      className="ga-match-sidebar"
      data-testid="grand-archive-sidebar"
      opponent={toGrandArchiveParticipant(fixture, opponentSeat, "opponent")}
      self={toGrandArchiveParticipant(fixture, selfSeat, "self")}
      activity={activity}
      activityLabel="Grand Archive match activity"
      automation={automation}
      actions={{
        className: "ga-match-action-dock",
        controls: (
          <div className="ga-match-dock-controls">
            <GrandArchivePresentationControls />
            {onUndoTurn ? (
              <GrandArchiveActionSlot
                label="Undo turn"
                reason={canUndoTurn ? undefined : "No turn to undo"}
              >
                <Button
                  variant="default"
                  disabled={Boolean(workspace.active) || !canUndoTurn}
                  aria-label="Undo turn"
                  onClick={onUndoTurn}
                >
                  Undo turn
                </Button>
              </GrandArchiveActionSlot>
            ) : null}
          </div>
        ),
        danger: (
          <GrandArchiveActionSlot label="Concede" reason={concedeReason}>
            <Button
              variant="subtle"
              className="ga-match-concede"
              data-danger="true"
              disabled={Boolean(concedeReason)}
              leftSection={<Flag size={15} aria-hidden="true" />}
              onClick={() => concedeInteraction && onBeginAction?.(concedeInteraction.id)}
            >
              Concede
            </Button>
          </GrandArchiveActionSlot>
        ),
      }}
    />
  );
}

function GrandArchiveActionSlot({
  label,
  reason,
  children,
}: {
  readonly label: string;
  readonly reason?: string;
  readonly children: ReactNode;
}) {
  return (
    <Tooltip label={reason ?? label} withArrow events={{ hover: true, focus: true, touch: true }}>
      <span
        className="ga-match-action-slot"
        role={reason ? "group" : undefined}
        aria-label={reason ? `${label} unavailable` : undefined}
        tabIndex={reason ? 0 : undefined}
      >
        {children}
      </span>
    </Tooltip>
  );
}

function toGrandArchiveParticipant(
  fixture: GrandArchiveHarnessFixture,
  seat: SimulatorSeat,
  role: "opponent" | "self",
): SimulatorMatchParticipant {
  const actingPlayerId = "playerId" in fixture.waitState ? fixture.waitState.playerId : undefined;
  const active = actingPlayerId === seat.id;
  const field = fixture.table.zones.find((zone) => zone.id === `${seat.id}:field`);
  const champion = fixture.entities.find(
    (entity) =>
      entity.kind === "leader" && entity.face === "public" && field?.entityIds.includes(entity.id),
  );
  const playerName = seat.role === "agent" ? "Practice opponent" : grandArchivePlayerLabel(seat);
  return {
    id: seat.id,
    role,
    name: playerName,
    shortLabel: role === "self" ? "YOU" : "OP",
    active,
    priority: active,
    status: active
      ? fixture.waitState.kind === "opportunity"
        ? "Opportunity"
        : fixture.waitState.kind === "pregame-action"
          ? "Pregame"
          : fixture.waitState.kind === "materialization-choice"
            ? "Materialize"
            : "Decision"
      : fixture.waitState.kind === "resolving"
        ? "Resolving"
        : fixture.waitState.kind === "game-over"
          ? "Finished"
          : "Waiting",
    connection: seat.connectionStatus ? (
      <span role="status">
        {seat.connectionStatus === "online"
          ? "Online"
          : seat.connectionStatus === "offline"
            ? "Offline"
            : seat.connectionStatus}
      </span>
    ) : undefined,
    meta: champion?.title ?? (role === "self" ? "You" : "Opponent"),
    clock: seat.timerMs === undefined ? undefined : formatGrandArchiveTimer(seat.timerMs),
  };
}

function formatGrandArchiveTimer(timerMs: number): string {
  const seconds = Math.max(0, Math.floor(timerMs / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function GrandArchiveTabletop(props: GrandArchiveTabletopProps) {
  const supportsPreview = Boolean(props.onPreviewProtocolInteraction);
  const fixture = useMemo(
    () => withGrandArchiveAttackControls(props.fixture, supportsPreview),
    [props.fixture, supportsPreview],
  );
  return (
    <PresentationSettingsProvider>
      <GrandArchiveInteractionLayer
        fixture={fixture}
        onSubmit={props.onSubmitProtocolInteraction}
        onPreview={props.onPreviewProtocolInteraction}
        errorMessage={props.errorMessage}
      >
        <GrandArchiveTabletopContent {...props} fixture={fixture} />
      </GrandArchiveInteractionLayer>
    </PresentationSettingsProvider>
  );
}

function GrandArchiveTabletopContent(props: GrandArchiveTabletopProps) {
  const workspace = useGrandArchiveInteractionWorkspace();
  const portrait = useMediaQuery(
    "(orientation: portrait) and (max-width: 900px), (orientation: portrait) and (pointer: coarse)",
    false,
  );
  const rotationGuard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!portrait) return;
    const previousFocus = document.activeElement;
    const restoreBackground = rotationGuard.current
      ? isolateModal(rotationGuard.current)
      : undefined;
    rotationGuard.current?.focus();
    // Portalled dialogs and window shortcuts must not remain usable behind the guard.
    const blockKeys = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && [" ", "Enter"].includes(event.key))
        event.preventDefault();
      event.stopImmediatePropagation();
    };
    const retainFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !rotationGuard.current?.contains(event.target))
        rotationGuard.current?.focus();
    };
    window.addEventListener("focusin", retainFocus);
    window.addEventListener("keydown", blockKeys, true);
    return () => {
      window.removeEventListener("keydown", blockKeys, true);
      window.removeEventListener("focusin", retainFocus);
      restoreBackground?.();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [portrait]);
  const { fixture } = props;
  const [actionSerial, setActionSerial] = useState(0);
  const [activeTab, setActiveTab] = useState<SimulatorActivityTab>("combined");
  const [pendingConcede, setPendingConcede] = useState<string | null>(null);
  const concedeDialogRef = useGrandArchiveDialogFocus<HTMLElement>(pendingConcede !== null, () =>
    setPendingConcede(null),
  );
  const beginAction = props.onSubmitProtocolInteraction
    ? (interactionId: string) => {
        setActionSerial((serial) => serial + 1);
        const interaction = fixture.interactions.find(
          (candidate) => candidate.id === interactionId,
        );
        if ((props.confirmConcede ?? true) && interaction?.movePreview.command === "concede") {
          setPendingConcede(interactionId);
          return;
        }
        workspace.beginAction(interactionId);
      }
    : undefined;
  const activity = createGrandArchiveSidebarActivity({
    fixture,
    ...(props.fixtures ? { fixtures: props.fixtures } : {}),
    ...(props.onSelectFixture ? { onSelectFixture: props.onSelectFixture } : {}),
    ...(props.chat ? { chat: props.chat } : {}),
    ...(props.historyAccessory ? { historyAccessory: props.historyAccessory } : {}),
    ...(props.errorMessage ? { errorMessage: props.errorMessage } : {}),
    onBeginAction: workspace.active ? undefined : beginAction,
    activeTab,
    onActiveTabChange: setActiveTab,
  });
  const sidebar = (
    <GrandArchiveSidebar
      fixture={fixture}
      activity={activity}
      automation={props.automation}
      canUndoTurn={props.canUndoTurn}
      canConcede={props.canConcede}
      onUndoTurn={props.onUndoTurn}
      onBeginAction={beginAction}
    />
  );
  const board = (
    <div
      className="ga-tabletop"
      data-testid="grand-archive-tabletop"
      data-action-attention-target
      tabIndex={-1}
    >
      <div className="ga-board">
        <GrandArchiveBoard
          fixture={fixture}
          canAct={!portrait && Boolean(props.onSubmitProtocolInteraction)}
          canUndo={props.canUndo}
          onUndo={props.onUndo}
          feedbackResetKey={props.feedbackResetKey}
        />
      </div>
    </div>
  );

  return (
    <>
      <div
        className="ga-landscape-session"
        inert={portrait}
        aria-hidden={portrait || undefined}
        style={portrait ? { visibility: "hidden" } : undefined}
      >
        <GrandArchivePresentationFeedback fixture={fixture} resetKey={props.feedbackResetKey} />
        <SimulatorViewportShell
          className="ga-viewport-shell"
          data-game="grand-archive"
          data-theme="dark"
          sidebar={sidebar}
          defaultSidebarOpen
          mobileChrome="overlay"
          mobilePanel={sidebar}
          sidebarLabel="Grand Archive match activity"
          mobilePanelLabel="Grand Archive match activity"
          mobileTopRail={({ openSidebar, closeSidebar }) => (
            <div className="ga-mobile-rail ga-mobile-rail-top">
              <GrandArchiveMobileActionFocus serial={actionSerial} closeSidebar={closeSidebar} />
              <div>
                <strong>
                  {fixture.combatView?.active
                    ? "Combat"
                    : fixture.table.status.phase.split(" · ")[0]}
                </strong>
                <span>Turn {fixture.table.status.turn}</span>
              </div>
              <button type="button" onClick={openSidebar} aria-label="Open match activity">
                <Menu aria-hidden="true" size={20} />
              </button>
            </div>
          )}
          tabletop={board}
        />
        {pendingConcede ? (
          <div className="ga-concede-backdrop" role="presentation">
            <section
              ref={concedeDialogRef}
              className="ga-concede-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="ga-concede-title"
              tabIndex={-1}
            >
              <p>Irreversible action</p>
              <h2 id="ga-concede-title">Concede this match?</h2>
              <span>This immediately ends the game as a loss and cannot be undone.</span>
              <div>
                <button type="button" onClick={() => setPendingConcede(null)} data-dialog-autofocus>
                  Keep playing
                </button>
                <button
                  type="button"
                  data-danger="true"
                  data-testid="ga-concede-confirm"
                  onClick={() => {
                    workspace.beginAction(pendingConcede);
                    setPendingConcede(null);
                  }}
                >
                  Concede match
                </button>
              </div>
            </section>
          </div>
        ) : null}
      </div>
      {portrait ? (
        <div
          className="ga-landscape-guard"
          ref={rotationGuard}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Turn to landscape"
        >
          <LandscapeNotice body="Turn your device sideways to play Grand Archive." />
        </div>
      ) : null}
    </>
  );
}

function GrandArchiveMobileActionFocus({
  serial,
  closeSidebar,
}: {
  readonly serial: number;
  readonly closeSidebar: () => void;
}) {
  const previous = useRef(serial);
  useEffect(() => {
    if (previous.current === serial) return;
    previous.current = serial;
    closeSidebar();
  }, [serial, closeSidebar]);
  return null;
}
