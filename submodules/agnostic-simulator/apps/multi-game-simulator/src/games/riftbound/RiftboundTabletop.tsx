import { m } from "../../i18n/messages";
import { Ellipsis, Play, Pause, SkipForward, Settings, ChevronRight, List } from "lucide-react";
import { BoardTransferContacts, RuneTransferContacts } from "./transfer-contacts";
import { type RiftboundCorrectionSession } from "./RiftboundCorrection";
import type { OpeningStage, RiftboundOpeningSelection } from "./RiftboundMatchOpening";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import type { SimulatorAudioCueId } from "@tcg/protocol";

import { useManualFeedback } from "./manual-feedback";
import { useManualCardFlights, type AutomatedFlightHints } from "./ManualCardFlights";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useRiftboundNeedsLandscape } from "./use-riftbound-orientation";
import { Alert, Modal, Portal } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { IconMenu2 } from "@tabler/icons-react";
import { type SimulatorZone } from "@tcg/simulator-contract";
import {
  LandscapeNotice,
  SimulatorViewportShell,
  useSimulatorViewportSidebarTools,
  TabletopStatementsPanel,
  CARD_PRESENTATION_LAYERS,
} from "@tcg/simulator-ui";
import type {
  RiftboundClientCardV1,
  RiftboundClientMatchActionInputV1,
  RiftboundClientMatchActionV1,
  RiftboundClientMatchStateV1,
  RiftboundTableZone,
} from "@tcg/riftbound-tabletop";
import { RiftboundWaitingPass } from "./RiftboundPrimaryButton";
import { RiftboundSettings } from "./RiftboundSettings";
import { RiftboundArena } from "./RiftboundArena";
import { RiftboundMatchActions } from "./RiftboundMatchActions";
import { RiftboundMoveLog } from "./RiftboundMoveLog";
import { AssistedHelpers } from "./AssistedHelpers";
import "./riftbound.css";
import "./riftbound-corner.css";

export interface RiftboundTabletopProps {
  sessionKey?: string;
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  readOnly?: boolean;
  readOnlyLabel?: string;
  /** Automated live steps can animate while player mutations remain locked. */
  animateReadOnly?: boolean;
  feedbackCues?: readonly SimulatorAudioCueId[];
  captureTransitionRef?: RefObject<((hints?: AutomatedFlightHints) => void) | null>;
  defaultSidebarOpen?: boolean;
  pending?: boolean;
  conflict?: string | null;
  onDismissConflict?: () => void;
  openingControls?: ReactNode;
  openingSelection?: RiftboundOpeningSelection;
  openingStage?: OpeningStage;
  boardInteraction?: RiftboundBoardInteraction;
  decisionOwner?: "p1" | "p2";
  boardControls?: ReactNode;
  botPlayback?: {
    automatic: boolean;
    canStep: boolean;
    onStep: () => void;
    onAutomaticChange: (automatic: boolean) => void;
  };
  gameSettings?: ReactNode;
  correction?: RiftboundCorrectionSession;
  spectating?: boolean;
  sidebarExtra?: ReactNode;
  replayControls?: ReactNode;
  recoveryPrompt?: ReactNode;
  renderActionControls?: (
    dispatch: (action: RiftboundClientMatchActionInputV1) => void,
  ) => ReactNode;
  onRecover?: (direction: "rewind" | "forward") => void;
  onAction?: (action: RiftboundClientMatchActionV1) => void;
}

export function RiftboundTabletop({
  sessionKey,
  state,
  viewerId,
  readOnly = false,
  readOnlyLabel = m.replay_read_only(),
  animateReadOnly = false,
  feedbackCues,
  captureTransitionRef,
  defaultSidebarOpen = false,
  pending = false,
  conflict,
  onDismissConflict,
  openingControls,
  openingSelection,
  openingStage,
  boardInteraction,
  decisionOwner,
  boardControls,
  botPlayback,
  gameSettings,
  correction,
  spectating,
  sidebarExtra,
  replayControls,
  recoveryPrompt,
  renderActionControls,
  onAction,
  onRecover,
}: RiftboundTabletopProps) {
  const [menuOpen, setMenuOpen] = useState(defaultSidebarOpen);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useLocalStorage({
    key: "riftbound.corner-theme",
    defaultValue: "runeforge",
  });
  const sidebarTools = useSimulatorViewportSidebarTools();
  const [sidebarActionsHost, setSidebarActionsHost] = useState<HTMLDivElement | null>(null);
  const [helperTriggerHost, setHelperTriggerHost] = useState<HTMLDivElement | null>(null);
  useManualFeedback(state, readOnly && !animateReadOnly, viewerId, feedbackCues);
  const transferHints = useRef<AutomatedFlightHints | undefined>(undefined);
  const cardFlights = useManualCardFlights(
    state,
    readOnly && !animateReadOnly,
    viewerId,
    spectating,
  );
  useLayoutEffect(() => {
    if (!captureTransitionRef) return;
    captureTransitionRef.current = (hints) => {
      transferHints.current = hints;
      cardFlights.capture(undefined, true, hints);
    };
    return () => {
      captureTransitionRef.current = null;
    };
  });
  const opponentId = state.players.find((id) => id !== viewerId) ?? state.players[1];
  const needsLandscape = useRiftboundNeedsLandscape();
  const controlsDisabled = readOnly || pending || !!state.terminal || needsLandscape;
  const hosted = state.runtimeProfile === "automated-hosted";
  const automated = hosted || state.runtimeProfile === "automated-practice";
  const status = automated
    ? hosted
      ? m.hosted_automated()
      : m.practice_vs_bot()
    : readOnly
      ? readOnlyLabel
      : pending
        ? m.saving()
        : (conflict ?? m.synced());
  const dispatch = (action: RiftboundClientMatchActionInputV1) => {
    if (controlsDisabled) return;
    cardFlights.capture(action);
    onAction?.({
      ...action,
      actorId: viewerId,
      actionId: crypto.randomUUID(),
      at: Date.now(),
    });
  };

  const botTools = botPlayback && (
    <div className="riftbound-bot-playback" role="group" aria-label={m.bot_playback()}>
      {!botPlayback.automatic && (
        <button
          type="button"
          className="riftbound-bot-labeled"
          aria-label={m.next_bot_decision()}
          title={m.next_bot_decision()}
          disabled={!botPlayback.canStep}
          onClick={botPlayback.onStep}
        >
          <SkipForward size={16} aria-hidden="true" />
          <span>
            {m.next()}
            <span className="riftbound-bot-step-detail"> {m.bot_decision()}</span>
          </span>
        </button>
      )}
      <button
        type="button"
        className={botPlayback.automatic ? "riftbound-bot-labeled" : undefined}
        aria-label={botPlayback.automatic ? m.pause_bot() : m.resume_automatic_play()}
        data-paused={!botPlayback.automatic}
        title={botPlayback.automatic ? m.pause_bot() : m.resume_automatic_play()}
        onClick={() => botPlayback.onAutomaticChange(!botPlayback.automatic)}
      >
        {botPlayback.automatic ? (
          <>
            <Pause size={16} aria-hidden="true" />
            <span>{m.pause_bot()}</span>
          </>
        ) : (
          <>
            <Play size={16} aria-hidden="true" />
            <span>{m.play()}</span>
          </>
        )}
      </button>
    </div>
  );

  const cornerControls = (mobile: boolean) => (
    <nav
      className={mobile ? "riftbound-mobile-tools" : "riftbound-board-tools"}
      data-corner-theme={theme}
      aria-label={m.board_controls()}
    >
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label={mobile ? m.open_match_panel() : m.expand_sidebar()}
        aria-expanded={menuOpen}
        title={m.match_panel()}
      >
        <IconMenu2 size={18} aria-hidden="true" />
        <Ellipsis className="riftbound-more" aria-hidden size={20} />
      </button>
      <button
        className="riftbound-settings-trigger"
        aria-label={m.settings()}
        title={m.settings()}
        aria-expanded={settingsOpen}
        onClick={() => setSettingsOpen(true)}
      >
        <Settings size={18} aria-hidden="true" />
      </button>
      {botTools}
      {automated && (
        <RiftboundMoveLog spectating={spectating} state={state} viewerId={viewerId} floating />
      )}
    </nav>
  );

  const matchActions =
    !readOnly && !state.terminal ? (
      <RiftboundMatchActions
        onDraw={() => dispatch({ type: "draw", ownerId: viewerId, count: 1 })}
        onConcede={() => dispatch({ type: "end_game", winnerId: opponentId, reason: "concession" })}
        disabled={controlsDisabled}
      />
    ) : null;

  const sidebar = (
    <div className="riftbound-sidebar">
      {openingControls ? (
        <section className="riftbound-sidebar-extra">{openingControls}</section>
      ) : null}
      <header className="riftbound-sidebar-header">
        <div>
          <strong>{m.riftbound_label()}</strong>
          <span>
            {automated
              ? hosted
                ? m.hosted_automated()
                : m.practice_vs_bot()
              : m.assisted_tabletop()}
          </span>
        </div>
        <div className="riftbound-status" aria-live="polite">
          {status}
        </div>
      </header>
      <button className="riftbound-menu-primary" onClick={() => setMenuOpen(false)}>
        <Play size={20} aria-hidden="true" />
        {m.return_to_game()}
      </button>
      <button
        className="riftbound-menu-settings"
        onClick={() => {
          setMenuOpen(false);
          setSettingsOpen(true);
        }}
      >
        <Settings size={20} aria-hidden="true" />
        <span>{m.settings()}</span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {!readOnly && !automated && (
        <section className="riftbound-sidebar-extra">
          <div ref={setHelperTriggerHost} />
        </section>
      )}
      {!sidebarExtra && botTools}
      <div ref={setSidebarActionsHost} />
      <RiftboundMoveLog spectating={spectating} state={state} viewerId={viewerId} />
      <details className="riftbound-menu-activity">
        <summary>
          <List size={20} aria-hidden="true" />
          {m.match_activity()} <ChevronRight size={18} aria-hidden="true" />
        </summary>
        <TabletopStatementsPanel
          className="riftbound-statements"
          state={state}
          viewerId={viewerId}
          readOnly={readOnly}
          disabled={pending}
          onAction={dispatch}
        />
      </details>
      {sidebarExtra ? <section className="riftbound-sidebar-extra">{sidebarExtra}</section> : null}
      {renderActionControls ? (
        <section className="riftbound-sidebar-extra">{renderActionControls(dispatch)}</section>
      ) : null}
      <div className="riftbound-sidebar-actions">{replayControls ?? matchActions}</div>
    </div>
  );

  const tabletop = (
    <RuneTransferContacts.Provider value={transferHints.current?.runes}>
      <BoardTransferContacts.Provider value={transferHints.current?.board}>
        <RiftboundArena
          readOnlyLabel={readOnlyLabel}
          key={sessionKey}
          state={state}
          viewerId={viewerId}
          disabled={controlsDisabled}
          readOnly={readOnly}
          animateReadOnly={animateReadOnly}
          pending={pending}
          dispatch={dispatch}
          recover={onRecover}
          sidebarActionsHost={sidebarActionsHost}
          closeMatchMenu={() => setMenuOpen(false)}
          transferringCards={cardFlights.masked}
          captureDragSource={cardFlights.captureDragSource}
          flyingCards={cardFlights.flyingCards}
          clearDragSource={cardFlights.clearDragSource}
          openingSelection={openingSelection}
          openingStage={openingStage}
          boardInteraction={boardInteraction}
          decisionOwner={decisionOwner}
          recoveryPrompt={recoveryPrompt}
          boardControls={
            openingStage && boardInteraction && !boardControls ? (
              <div className="riftbound-turn-control" aria-label={m.turn_controls()}>
                <div className="riftbound-turn-action-row">
                  <RiftboundWaitingPass reason={m.finish_opening_hand()} />
                </div>
              </div>
            ) : (
              boardControls
            )
          }
          correction={correction}
        />
      </BoardTransferContacts.Provider>
    </RuneTransferContacts.Provider>
  );

  return (
    <>
      {conflict && (!readOnly || hosted) && (
        <Portal>
          <Alert
            className="riftbound-server-feedback"
            style={{ zIndex: CARD_PRESENTATION_LAYERS.focus + 2 }}
            color="red"
            title={m.table_update()}
            role="alert"
            withCloseButton={!!onDismissConflict}
            closeButtonLabel={m.dismiss_table_update()}
            onClose={onDismissConflict}
          >
            {conflict}
          </Alert>
        </Portal>
      )}
      {needsLandscape &&
        createPortal(
          <LandscapeNotice
            className="riftbound-orientation-notice"
            title={m.rotate_to_landscape()}
            body={m.rotate_phone()}
            detail={m.match_stays_open()}
          />,
          document.body,
        )}
      <div inert={needsLandscape} style={{ display: "contents" }}>
        {cardFlights.layer}
        <Modal
          returnFocus={!settingsOpen}
          opened={menuOpen && !needsLandscape}
          onClose={() => setMenuOpen(false)}
          title={m.match_menu()}
          closeButtonProps={{ "aria-label": m.close_match_menu() }}
          centered
          size={440}
          classNames={{
            content: "riftbound-menu-dialog",
            header: "riftbound-menu-heading",
            title: "riftbound-menu-title",
            body: "riftbound-menu-body",
          }}
          overlayProps={{ backgroundOpacity: 0.55, blur: 1 }}
        >
          {sidebar}
          {sidebarTools && <div aria-label={m.simulator_debug_tools()}>{sidebarTools}</div>}
        </Modal>
        {settingsOpen && !needsLandscape && (
          <RiftboundSettings
            theme={theme}
            onThemeChange={setTheme}
            gameSettings={gameSettings}
            onBack={() => {
              setSettingsOpen(false);
              setMenuOpen(true);
            }}
            onClose={() => setSettingsOpen(false)}
          />
        )}
        <SimulatorViewportShell
          className={`riftbound-tabletop riftbound-frame-${theme}`}
          tabletopClassName={automated ? "riftbound-automated-playfield" : undefined}
          defaultSidebarOpen={false}
          desktopCollapsedControls={() => cornerControls(false)}
          tabletop={tabletop}
          sidebar={sidebar}
          mobilePanel={sidebar}
          mobileChrome="overlay"
          mobileTopRail={() => cornerControls(true)}
        >
          {!readOnly && !automated && (
            <AssistedHelpers
              state={state}
              viewerId={viewerId}
              disabled={controlsDisabled}
              dispatch={dispatch}
              triggerHost={helperTriggerHost}
              closeMatchMenu={() => setMenuOpen(false)}
            />
          )}
        </SimulatorViewportShell>
      </div>
    </>
  );
}

export function zoneModel(
  ownerId: string,
  zone: RiftboundTableZone,
  cards: RiftboundClientCardV1[],
): SimulatorZone {
  const role =
    zone === "play" || zone === "battlefieldTwo" || zone === "battlefieldThree" || zone === "base"
      ? "battlefield"
      : zone === "runeDeck"
        ? "deck"
        : zone === "champion"
          ? "leader"
          : zone === "runes"
            ? "resource"
            : zone === "battlefields"
              ? "support"
              : zone === "legend"
                ? "leader"
                : zone === "banished" || zone === "chain"
                  ? "custom"
                  : zone;
  return {
    id: `${ownerId}:${zone}`,
    label: zone[0]!.toUpperCase() + zone.slice(1),
    role,
    ownerId,
    visibility: zone === "hand" ? "owner" : "public",
    entityIds: cards.map((card) => card.id),
    hint: zone,
    layoutHint: zone === "deck" || zone === "discard" ? "stack" : zone === "hand" ? "fan" : "row",
  };
}
