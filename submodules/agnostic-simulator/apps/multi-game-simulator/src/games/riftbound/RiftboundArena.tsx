import { Trophy, Sun, Crown, RotateCw } from "lucide-react";
import { PileArena, RiftboundPileReveal } from "./RiftboundPileReveal";
import { cardMotionMs, normalMotionScale } from "@tcg/simulator-runtime/animation";
import { m } from "../../i18n/messages";
import { PhoneWidth } from "./RiftboundDecisionTray";
import { RiftboundPhoneChain } from "./RiftboundPhoneChain";
import { RiftboundIdentityHalo } from "./RiftboundIdentityHalo";
import { BaseGearTitle, SceneGearTitle } from "./AttachedGearTitle";
import { RiftboundClashLine, RiftboundFieldDamageControls } from "./RiftboundFieldDamageControls";
import { RiftboundDamageRank } from "./RiftboundDamageRank";
import { RiftboundDamagePreview, RiftboundSplitBadge } from "./RiftboundDamagePreview";
import { orderedZoneCards, combatFormation, formationBreaks } from "./arena-layout";
import { sceneMarkerBoxes } from "./card-marker-art";
import { useBoardArrival, useBoardContactsReady } from "./use-board-arrival";
import { RiftboundTokenControl } from "./RiftboundTokenControl";
import { RiftboundUnitCount } from "./RiftboundUnitCount";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";
import type { Location } from "@tcg/riftbound-engine";
import { RiftboundCorrectionPanel, type RiftboundCorrectionSession } from "./RiftboundCorrection";
import {
  RiftboundBoardContextMenu,
  isRiftboundBoardMenuTarget,
  type RiftboundBoardMenuAction,
} from "./RiftboundBoardContextMenu";
import type { OpeningStage, RiftboundOpeningSelection } from "./RiftboundMatchOpening";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { actionStateDescription } from "./card-availability";
import type { CSSProperties, ReactNode } from "react";
import {
  isLandscapePhone,
  riftboundBoardLayout,
  riftboundPhoneLayout,
  type RiftboundBoardProfile,
} from "./board-layout";
import { motion as Motion } from "motion/react";
import { useRiftboundPresentation } from "./card-localization";
import { RiftboundCardInspection, RiftboundCardPreviewContext } from "./RiftboundCardInspection";
import { canInspectTabletopCard } from "./card-visibility";
import { tabletopMarkers, type TabletopMarker } from "./card-markers";
import { CardStatusIcon } from "./CardStatusIcon";
import { SceneCardMarkers } from "./SceneCardMarkers";
import { CardMarkers, CardMarkerDescription, cardMarkerRulesText } from "./CardMarkers";
import { riftboundCardBack } from "./card-backs";
import { createCardTextTexture } from "./card-texture-fallback";
import { boardArtworkCrop, boardArtworkFooter, boardCardAspect } from "./board-card-artwork";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { RiftboundCardFace as CardFace, RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundAnnotations } from "./RiftboundAnnotations";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { ManualTabletopOverlays } from "./ManualTabletopOverlays";
import { useManualInteractions } from "./manual-interactions";
import { ManualTabletopTools } from "./ManualTabletopTools";
import { RiftboundGestureWheel } from "./RiftboundGestureWheel";
import { RiftboundCardMenu } from "./RiftboundCardMenu";
import { RiftboundFieldMenu } from "./RiftboundFieldMenu";
import { reportManualMotion } from "./manual-motion-diagnostics";
import {
  sameTableSide,
  tableTeamScore,
  cardController,
  cardLocation,
} from "@tcg/riftbound-tabletop";
import { RiftboundDeckPeek } from "./RiftboundDeckPeek";
import { BattlefieldText, BattlefieldSummary, RiftboundZoneTotals } from "./BattlefieldSummary";
import { SceneMightBadge, sceneMightNumberPosition } from "./SceneMightBadge";
import { cardMight, cardMightAdjustment } from "./card-might";
import { RiftboundMightBadge, mightFrameUrl } from "./RiftboundMightBadge";
import { BaronRift } from "./BaronRift";
import { baronCardPose, useBaronArrival, type BaronArrival } from "./baron-arrival";
import { BattlefieldFrame } from "./BattlefieldFrame";
import { BattlefieldEnvironment } from "./BattlefieldEnvironment";
import { battlefieldEnvironment } from "./battlefield-environments";
import { RiftboundScore } from "./RiftboundScore";
import { RiftboundCardTarget } from "./RiftboundCardTarget";
import { Activity, useEffect, useLayoutEffect, useMemo, useState, useRef } from "react";
import { useMergedRef, useReducedMotion, useResizeObserver } from "@mantine/hooks";
import { pointerWithin, rectIntersection } from "@dnd-kit/core";
import { Button, Tooltip } from "@mantine/core";
import { useFrame, useThree } from "@react-three/fiber";
import { OrthographicCamera, Path, Shape, Vector3 } from "three";
import { TabletopCanvas } from "@tcg/simulator-presentation/tabletop";
import { SceneCard, useCardPose, useSceneTextures } from "@tcg/simulator-presentation/three";
import {
  cardArtworkRequest,
  SimulatorEntityVisualProvider,
  TargetFilterModal,
  createDragMotion,
  type DragMotion,
  PointerDroppable,
  PointerDragDropSurface,
} from "@tcg/simulator-ui";
import type {
  RiftboundClientMatchStateV1,
  RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import {
  arrangeBattlefieldCards,
  arenaViewportLayout,
  battlefieldCard,
  battlefieldOrder,
  arenaZones,
  arenaZoneCards,
  type RiftboundArenaZone,
} from "./arena-layout";

import { previewMovePlan } from "./move-plan-preview";
import "./riftbound-arena.css";
import "./riftbound-landscape.css";
import "./riftbound-board-layout.css";
import "./riftbound-phone.css";
import "./riftbound-open-edge.css";
import { RiftboundRuneArea } from "./RiftboundRuneArea";
import { RiftboundCardZone } from "./RiftboundCardZone";
import { RiftboundHand } from "./RiftboundHand";
import { RiftboundDragPreview } from "./RiftboundDragPreview";
import { riftboundTextureUrl } from "./card-art";
import { loadRiftboundArtwork } from "./riftbound-artwork-cache";

function hiddenDropTarget(id: string) {
  if (id.startsWith("hide:zone:")) return { intent: "hide" as const, zone: id.slice(5) };
  if (id.startsWith("play:zone:")) return { intent: "play" as const, zone: id.slice(5) };
}

type Bounds = { left: number; top: number; width: number; height: number };
export type Placement = {
  artTile?: boolean;
  markers: TabletopMarker[];
  card: RiftboundClientMatchStateV1["cards"][string];
  attachmentStep: number;
  entity: SimulatorEntity;
  id: string;
  zoneId: string;
  x: number;
  z: number;
  y: number;
  width: number;
  aspect: number;
  turn: number;
  url: string;
  concealed: boolean;
  might?: number;
  mightFrame: string;
  mightAdjustment: number;
};

// SceneCard fits this window to the tile without stretching the original art.
const phoneArtWindow = { x: 0.105, y: 0.064, width: 0.79, height: 0.4 };

function boardTextureUrl(url?: string) {
  const source = url && riftboundTextureUrl(url);
  return source ? cardArtworkRequest(source).src : "";
}

export function RiftboundArena({
  state: authoritativeState,
  viewerId,
  disabled,
  pending = false,
  readOnly,
  animateReadOnly = false,
  dispatch,
  recover,
  transferringCards = new Set<string>(),
  captureDragSource,
  clearDragSource,
  flyingCards = new Set<string>(),
  readOnlyLabel = m.replay_read_only(),
  sidebarActionsHost,
  closeMatchMenu,
  openingSelection,
  openingStage,
  boardInteraction,
  decisionOwner,
  boardControls,
  recoveryPrompt,
  correction,
}: {
  state: RiftboundClientMatchStateV1;
  openingSelection?: RiftboundOpeningSelection;
  openingStage?: OpeningStage;
  boardInteraction?: RiftboundBoardInteraction;
  decisionOwner?: "p1" | "p2";
  boardControls?: ReactNode;
  recoveryPrompt?: ReactNode;
  correction?: RiftboundCorrectionSession;
  viewerId: string;
  disabled: boolean;
  pending?: boolean;
  readOnly: boolean;
  animateReadOnly?: boolean;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
  recover?: (direction: "rewind" | "forward") => void;
  readOnlyLabel?: string;
  sidebarActionsHost?: HTMLElement | null;
  closeMatchMenu?: () => void;
  transferringCards?: ReadonlySet<string>;
  flyingCards?: ReadonlySet<string>;
  captureDragSource?: (
    id: string,
    rect: { x: number; y: number; width: number; height: number },
  ) => void;
  clearDragSource?: () => void;
}) {
  const previewCards = boardInteraction?.movePreview?.cards;
  const previewZone = boardInteraction?.movePreview?.zone;
  const state = useMemo(
    () =>
      previewMovePlan(
        authoritativeState,
        previewCards && previewZone ? { cards: previewCards, zone: previewZone } : undefined,
      ),
    [authoritativeState, previewCards, previewZone],
  );
  const { entityFor, cardName } = useRiftboundPresentation();
  const [watchedOpponent, setWatchedOpponent] = useState(
    state.players.find((id) => id !== viewerId) ?? state.players[1],
  );
  const shownOpponent =
    watchedOpponent !== viewerId && state.players.includes(watchedOpponent)
      ? watchedOpponent
      : state.players.find((id) => id !== viewerId);
  const railPlayers = state.players.filter((id) => id === viewerId || id === shownOpponent);
  const [arenaRef, arenaBounds] = useResizeObserver();
  const fieldCount = battlefieldOrder(state).length;
  const phone = isLandscapePhone(arenaBounds);
  const openEdge = phone && state.players.length === 2 && !openingStage;
  const dockIdentities =
    !phone && !openingStage && (arenaBounds.height <= 760 || arenaBounds.width <= 700);
  // Leave a strip above the resting hand for the lifted identities, piles and controls.
  const boardHeight = dockIdentities ? Math.max(0, arenaBounds.height - 40) : arenaBounds.height;
  const layout = useMemo(
    () =>
      (phone ? riftboundPhoneLayout : riftboundBoardLayout)(
        { width: arenaBounds.width, height: boardHeight },
        fieldCount,
        openEdge,
      ),
    [openEdge, phone, arenaBounds.width, boardHeight, fieldCount],
  );
  const arenaNodeRef = useRef<HTMLDivElement | null>(null);
  const mergedArenaRef = useMergedRef(arenaRef, arenaNodeRef);
  const { portraitTablet, compact, wide } = arenaViewportLayout(
    arenaBounds.width,
    arenaBounds.height,
  );
  const combat = boardInteraction?.combat;
  const clashZone =
    combat && (combat.yours !== undefined || boardInteraction?.damageBoardControls)
      ? combat.zone
      : undefined;
  const zones = useMemo(
    () =>
      arenaZones(
        state,
        viewerId,
        layout.profile,
        layout.scale,
        clashZone ? { zone: clashZone, short: layout.rect.height < 500 } : undefined,
      ),
    [state, viewerId, layout.profile, layout.scale, layout.rect.height, clashZone],
  );
  const fieldOwner = (zone: RiftboundArenaZone["zone"]) =>
    battlefieldCard(state, zone)?.ownerId ?? state.players[zone === "play" ? 0 : 1];
  const sharedZones = zones.filter((zone) => zone.ownerId === "shared");
  const fieldStatus = (zone: RiftboundArenaZone["zone"]) =>
    boardInteraction?.activeBattlefield === zone
      ? boardInteraction.movePlan
        ? phone
          ? m.move()
          : m.preparing_move()
        : m.showdown()
      : state.manual?.focus?.field === zone
        ? m.focus()
        : undefined;
  const fieldSide = (zone: string) =>
    zone === sharedZones[0]?.zone ? "left" : zone === sharedZones.at(-1)?.zone ? "right" : "center";
  const [browsing, setBrowsing] = useState<{
    player: string;
    zone: RiftboundArenaZone["zone"];
    label: string;
  } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [boardMenu, setBoardMenu] = useState<{ x: number; y: number } | null>(null);
  const [fieldMenu, setFieldMenu] = useState<{
    field: RiftboundArenaZone["zone"];
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    setFieldMenu(null);
    setBoardMenu(null);
    const clear = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFieldMenu(null);
    };
    window.addEventListener("keydown", clear);
    return () => window.removeEventListener("keydown", clear);
  }, [state.manual?.branchId, viewerId, disabled]);
  const [inspected, setInspected] = useState<string | null>(null);
  const consentPrompt =
    correction?.proposal && !correction.enabled ? (
      <RiftboundCorrectionPanel state={state} session={correction} viewerId={viewerId} />
    ) : (
      recoveryPrompt
    );
  const consentPending = Boolean(consentPrompt);
  const manual = useManualInteractions({
    state,
    viewerId,
    disabled,
    pending,
    consentPending,
    dispatch,
    selected,
    setSelected,
    inspect: setInspected,
    recover,
  });
  const gesture: typeof manual.gesture = (id, event, secondary) => {
    if (!boardInteraction) {
      manual.gesture(id, event, secondary);
      return;
    }
    if (event.shiftKey || secondary || !boardInteraction.onCard(id, event.ctrlKey || event.metaKey))
      setInspected(id);
  };
  useEffect(() => {
    const root = arenaNodeRef.current;
    if (!root) return;
    const wheel = (event: WheelEvent) => {
      const id =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-riftbound-card]")?.dataset.riftboundCard
          : undefined;
      if (id && manual.wheel(id, event.deltaY, event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    root.addEventListener("wheel", wheel, { passive: false });
    return () => root.removeEventListener("wheel", wheel);
  }, [manual]);
  const inspectedCard = inspected ? state.cards[inspected] : undefined;
  const canInspect = canInspectTabletopCard(inspectedCard, viewerId, state);
  const interactionLocked = disabled && !pending;
  const inspectionBranch = state.manual?.branchId ?? "initial";
  useEffect(() => {
    setSelected(null);
    setInspected(null);
    setBrowsing(null);
    setFieldMenu(null);
    setBoardMenu(null);
  }, [viewerId, interactionLocked, inspectionBranch]);
  const boardMenuActions: RiftboundBoardMenuAction[] = [];
  if (correction)
    boardMenuActions.push({
      id: "correction",
      label: correction.enabled
        ? m.exit_board_correction()
        : m.enable_manual_mode_board_correction(),
      disabled:
        correction.disabled ||
        (!correction.enabled && (!correction.canRequest || !!correction.proposal)),
      run: correction.enabled ? correction.exit : correction.request,
    });
  if (boardInteraction?.advance && !correction?.enabled && !consentPending) {
    boardMenuActions.push({ id: "advance", ...boardInteraction.advance });
  } else if (!readOnly && !boardInteraction && !consentPending) {
    boardMenuActions.push({
      id: "advance",
      label: manual.turnLabel,
      disabled: disabled || manual.turnWaiting,
      run: manual.advanceTurn,
    });
  }
  boardMenuActions.push(
    {
      id: "your-base",
      label: m.view_your_base(),
      run: () => setBrowsing({ player: viewerId, zone: "base", label: m.your_base() }),
    },
    {
      id: "your-trash",
      label: m.view_your_trash(),
      run: () => setBrowsing({ player: viewerId, zone: "discard", label: m.your_trash() }),
    },
  );
  if (shownOpponent)
    boardMenuActions.push({
      id: "opponent-trash",
      label: m.view_opponent_trash(),
      run: () => setBrowsing({ player: shownOpponent, zone: "discard", label: m.opponent_trash() }),
    });
  if (boardInteraction?.paymentPreference) {
    const preference = boardInteraction.paymentPreference;
    boardMenuActions.push({
      id: "payment",
      label: preference.automatic
        ? m.choose_resource_payments_manually()
        : m.pay_resources_automatically(),
      run: () => preference.onChange(!preference.automatic),
    });
  }
  if (selected || boardInteraction?.selectedIds.size) {
    boardMenuActions.push({
      id: "clear-selection",
      label: m.clear_selection(),
      run: () => {
        setSelected(null);
        boardInteraction?.onDragCancel?.();
      },
    });
  }
  if (!readOnly && !boardInteraction) {
    boardMenuActions.push(
      { id: "dice", label: m.roll_die(), disabled, run: () => manual.openWheel("dice") },
      { id: "tools", label: m.tabletop_tools(), disabled, run: () => manual.setToolsOpen(true) },
    );
    if (recover)
      boardMenuActions.push({
        id: "rewind",
        label: m.rewind_last_action(),
        disabled,
        run: () => recover("rewind"),
      });
  }
  const [hovered, setHovered] = useState<string | null>(null);
  const [handDrag, setHandDrag] = useState(false);
  const [peekDragging, setPeekDragging] = useState(false);
  const looked = (id: string) =>
    Object.values(state.manual?.inspections ?? {}).some(
      (i) => i.actorId === viewerId && i.cards.includes(id),
    );
  const [motion] = useState(() => createDragMotion<string>());
  const [dragGroup, setDragGroup] = useState<{ source: string; units: ReadonlySet<string> }>();
  const manualDrag =
    phone && !readOnly && !boardInteraction && dragGroup
      ? manual.dragOptions(dragGroup.source)
      : undefined;
  const dropChoices = boardInteraction?.dropChoices ?? manualDrag?.choices;
  const dropSource = dragGroup && state.cards[dragGroup.source];
  const [statusDocks] = useState(() => new Map<string, HTMLDivElement>());
  useEffect(() => () => motion.finish(), [motion]);
  const priorDragBoard = useRef(state);
  const priorPending = useRef(pending);
  const [lost, setLost] = useState(false);
  const [retry, setRetry] = useState(0);
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  useLayoutEffect(() => {
    const changed = priorDragBoard.current !== state;
    const requestFinished = priorPending.current && !pending;
    priorPending.current = pending;
    priorDragBoard.current = state;
    const drag = motion.getSnapshot();
    if (!drag) return;
    if (!handDrag) {
      if (changed) motion.finish();
      return;
    }
    if (drag.phase !== "pending") return;
    const card = state.cards[drag.source];
    if (
      boardInteraction?.stagedSource === drag.source ||
      flyingCards.has(drag.source) ||
      !card ||
      document.hidden ||
      (reduced && card.zone !== "hand")
    ) {
      motion.finish();
    } else if (
      card.zone === "hand" &&
      (boardInteraction ? !boardInteraction.dragSource : requestFinished)
    ) {
      clearDragSource?.();
      motion.returnToSource(reduced ? 0 : 180);
    } else if (card.zone !== "hand") {
      // A missing flight must not leave an orphaned drag visual (for example after recovery).
      const timer = setTimeout(() => motion.finish(), 250);
      return () => clearTimeout(timer);
    }
  }, [
    state,
    motion,
    handDrag,
    flyingCards,
    boardInteraction?.dragSource,
    boardInteraction?.stagedSource,
    reduced,
    pending,
    clearDragSource,
  ]);
  const baronDurationMs = Math.round(2400 * normalMotionScale(settings.animationSpeed));
  const baronArrival = useBaronArrival(state, reduced, baronDurationMs);
  const animationDuration = cardMotionMs("reposition", settings.animationSpeed) / 1000;
  // Reserve the title and rules strips outside both unit rows.
  // Use the fitted scale, with a bounded reserve on exceptionally short boards.
  const fieldEdgeSpace = Math.min(
    layout.profile.fieldDepth * 0.18,
    (compact ? 44 : 36) / Math.max(1, layout.scale),
  );
  // Side fields with enough horizontal room can fit the text beside a lone unit.
  const sideFieldUnitLane = !phone && layout.profile.fieldWidth * layout.scale >= 300;
  const unitLaneEdgeSpace = 10 / Math.max(1, layout.scale);
  const localHandClearance = phone ? 0 : (layout.handOverlap + 5) / Math.max(1, layout.scale);
  const gearReveal = 16 / Math.max(1, layout.scale);
  const gearByHost = useMemo(() => {
    const byHost = new Map<string, Placement["card"][]>();
    for (const gear of Object.values(state.cards)) {
      if (!gear.attachedTo) continue;
      const attached = byHost.get(gear.attachedTo) ?? [];
      attached.push(gear);
      byHost.set(gear.attachedTo, attached);
    }
    return byHost;
  }, [state.cards]);
  // The phone folds attachments into a count. Expose eligible equipment
  // next to that count, in attachment order, without copying the unit.
  const attachedTargets = (host: Placement, left: number, width: number) => {
    if (!phone || !boardInteraction || host.concealed) return null;
    const gear = gearByHost.get(host.id);
    if (!gear?.some((card) => boardInteraction.candidateIds.has(card.id))) return null;
    return (
      <div
        className="riftbound-phone-gear"
        data-side={left + width / 2 > layout.rect.width / 2 ? "left" : "right"}
      >
        {gear.map((card, index) => {
          if (!boardInteraction.candidateIds.has(card.id) || card.face !== "up") return null;
          const number = index + 1;
          const label = `${cardName(card.cardId, state)} ${number} · ${cardName(host.card.cardId, state)}`;
          return (
            <PointerDroppable
              key={card.id}
              id={`attach:${card.id}`}
              data-phone-drop={`attach:${card.id}`}
            >
              <button
                type="button"
                aria-label={label}
                aria-pressed={boardInteraction.selectedIds.has(card.id)}
                onClick={() => boardInteraction.onCard(card.id)}
              >
                <CardFace as="div" entity={entityFor(card, state, true)} fill />
                <CardMarkers card={card} state={state} />
                <b>{number}</b>
              </button>
            </PointerDroppable>
          );
        })}
      </div>
    );
  };
  const hiddenTarget = boardInteraction?.hiddenDestination;
  const previewRotation = boardInteraction?.hiddenPreview?.rotation ?? 0;
  const previewIntent = boardInteraction?.hiddenPreview?.intent;
  const previewCard = state.cards[boardInteraction?.hiddenPreview?.card ?? ""];
  const arranged = useMemo(
    () =>
      zones
        .filter((zone) => zone.zone !== "battlefields")
        .flatMap((zone) => {
          const cards = arenaZoneCards(state, zone.ownerId, zone.zone).filter(
            (card) => !card.attachedTo,
          );
          if (
            previewCard?.ownerId === viewerId &&
            previewIntent &&
            hiddenTarget === `zone:${zone.id}` &&
            (zone.zone === "play" ||
              zone.zone === "battlefieldTwo" ||
              zone.zone === "battlefieldThree")
          ) {
            cards.push({
              ...previewCard,
              id: "preview:hidden-choice",
              zone: zone.zone,
              hiddenAt: previewIntent === "hide" ? zone.zone : undefined,
              face: previewIntent === "hide" ? "down" : "up",
              rotation: previewRotation,
            });
          }
          const attachmentStep = (rowDepth: number) =>
            phone
              ? 0
              : Math.min(gearReveal * (zone.ownerId === "shared" ? 1.125 : 1), rowDepth * 0.14);
          const stackDepth = (row: typeof cards, rowDepth: number) =>
            Math.min(3, Math.max(0, ...row.map((unit) => gearByHost.get(unit.id)?.length ?? 0))) *
            attachmentStep(rowDepth);
          // Keep the mobile artwork and its projected hit area upright. The engine
          // rotation still drives the exhaust marker and the full inspection view.
          const artTile = (card: (typeof cards)[number]) =>
            openEdge &&
            card.face === "up" &&
            !card.hiddenAt &&
            state.cardDefinitions[card.cardId]?.cardType.toLowerCase() !== "battlefield";
          const sideways = (card: (typeof cards)[number]) =>
            !artTile(card) && card.rotation % 180 === 90;
          const handClearance =
            zone.zone === "base" && sameTableSide(state, zone.ownerId, viewerId)
              ? Math.min(localHandClearance, zone.depth * (wide ? 0.45 : 0.25))
              : 0;
          const innerBaseSpace = handClearance ? Math.min(0.1, zone.depth / 10) : 0;
          const baseDepth = zone.depth - 0.12 - handClearance + innerBaseSpace;
          const innerPadding = compact ? 0.07 : 0.175;
          const phoneBase = openEdge && zone.zone === "base";
          const gap = phoneBase ? 2 / layout.scale : compact ? 0.08 : 0.12;
          // Crop a full base into separate portraits. Use the same aspect for
          // the artwork, status badges and hit targets, including rested cards.
          const tileAspect =
            phoneBase && cards.length
              ? Math.min(
                  1.55,
                  Math.max(
                    0.55,
                    (zone.width - 2 * innerPadding - gap * (cards.length - 1)) /
                      (cards.length * baseDepth),
                  ),
                )
              : 1.55;
          const cardAspect = (card: (typeof cards)[number]) => {
            if (artTile(card)) return tileAspect;
            if (card.hiddenAt) return boardCardAspect(undefined, 744 / 1039);
            const definition = state.cardDefinitions[card.cardId];
            return boardCardAspect(
              definition?.imageUrl,
              definition?.cardType.toLowerCase() === "battlefield" ? 1038 / 744 : 744 / 1039,
              card.face === "down",
              card.token,
            );
          };
          return cards.map((card): Placement => {
            const def = state.cardDefinitions[card.cardId];
            const landscape = def?.cardType.toLowerCase() === "battlefield";
            const aspect = cardAspect(card);
            const shared = zone.ownerId === "shared";
            let ownCards = shared
              ? cards.filter(
                  (other) =>
                    sameTableSide(state, cardController(other), viewerId) ===
                    sameTableSide(state, cardController(card), viewerId),
                )
              : cards;
            const ranks = shared ? boardInteraction?.formationRanks : undefined;
            ownCards = combatFormation(ownCards, ranks);
            const useUnitLane =
              shared &&
              zone.x !== 0 &&
              sideFieldUnitLane &&
              ownCards.length <= 3 &&
              zone.width * layout.scale >= 300 + (ownCards.length - 1) * 80;
            // Small formations can use an empty opposing half. Contested fields
            // keep separate halves, with the same portrait cap and edge margin.
            const unopposedUnitLane = useUnitLane && cards.length === ownCards.length;
            // Reserve both halves of the chain strip even when it is empty.
            const dividerSpace = phone ? Math.min(22, layout.scale * 0.56) / layout.scale : 0.2;
            const availableDepth = shared
              ? zone.depth * (unopposedUnitLane ? 0.78 : 0.5) -
                (phone
                  ? dividerSpace + 4 / layout.scale
                  : useUnitLane
                    ? unitLaneEdgeSpace + 3 / layout.scale
                    : 0.2 + fieldEdgeSpace)
              : baseDepth;
            const groupGap = gap * 2;
            const moveSlot =
              !phone &&
              boardInteraction?.movePlan &&
              zone.zone === previewZone &&
              sameTableSide(state, cardController(card), viewerId)
                ? 100 / layout.scale
                : 0;

            const availableWidth =
              zone.width -
              2 * innerPadding -
              (moveSlot ||
                (useUnitLane && ownCards.length > 1
                  ? Math.min(zone.width * 0.28, 140 / layout.scale)
                  : 0));
            // Pick the largest readable arrangement across the entire zone, not
            // a fixed card count. Rested cards and exposed gear consume real space.
            let columns = ownCards.length;
            let bestWidth = 0;
            for (
              let candidate = shared ? 1 : ownCards.length;
              candidate <= ownCards.length;
              candidate++
            ) {
              const candidateCards =
                shared &&
                (zone.zone === "play" ||
                  zone.zone === "battlefieldTwo" ||
                  zone.zone === "battlefieldThree")
                  ? arrangeBattlefieldCards(ownCards, zone.zone, candidate, zone.x < 0)
                  : ownCards;
              const candidateRows = Math.ceil(ownCards.length / candidate);
              const candidateDepth = availableDepth / candidateRows;
              // Bases use their actual row space; a battlefield-sized cap left
              // large empty bands above and below otherwise readable cards.
              // Compact faces can be wider at the same visual area. Use one cap for
              // the entire row so mixed token/standard frames stay aligned.
              const compactScale = Math.min(
                ...ownCards.map((unit) => Math.sqrt(cardAspect(unit) / (744 / 1039))),
              );
              let candidateWidth = shared
                ? landscape
                  ? 1.85
                  : 1.55 * compactScale
                : 112 / Math.max(1, layout.scale);
              if (useUnitLane) {
                const displayWidth = zone.width * 0.3;
                candidateWidth = Math.min(
                  sideways(card) ? displayWidth * aspect : displayWidth,
                  landscape ? 1.85 : 1.95 * compactScale,
                  // Empty fields provide breathing room, not oversized unit portraits.
                  112 / Math.max(1, layout.scale),
                );
              }
              for (let start = 0; start < ownCards.length; start += candidate) {
                const row = candidateCards.slice(start, start + candidate);
                const groupSpace = formationBreaks(row, ranks).reduce(
                  (sum, n) => sum + n * groupGap,
                  0,
                );
                const units = row.reduce(
                  (sum, unit) => sum + (sideways(unit) ? 1 / cardAspect(unit) : 1),
                  0,
                );
                candidateWidth = Math.min(
                  candidateWidth,
                  shared || phone
                    ? (availableWidth - gap * (row.length - 1) - groupSpace) / units
                    : Infinity,
                  (candidateDepth -
                    (shared && !useUnitLane ? 0.08 : 0) -
                    stackDepth(row, candidateDepth)) /
                    Math.max(...row.map((unit) => (sideways(unit) ? 1 : 1 / cardAspect(unit)))),
                );
              }
              if (candidateWidth >= bestWidth) {
                bestWidth = candidateWidth;
                columns = candidate;
              }
            }
            if (
              shared &&
              (zone.zone === "play" ||
                zone.zone === "battlefieldTwo" ||
                zone.zone === "battlefieldThree")
            )
              ownCards = arrangeBattlefieldCards(ownCards, zone.zone, columns, zone.x < 0);
            const index = ownCards.indexOf(card);
            const rows = Math.ceil(ownCards.length / columns);
            const row = Math.floor(index / columns);
            const column = index % columns;
            const rowCards = ownCards.slice(row * columns, (row + 1) * columns);
            const breaks = formationBreaks(rowCards, ranks);
            const groupSpace = breaks.reduce((sum, n) => sum + n * groupGap, 0);
            const slotFactors = rowCards.map((other) =>
              sideways(other) ? 1 / cardAspect(other) : 1,
            );
            const rowUnits = slotFactors.reduce((sum, factor) => sum + factor, 0);
            const rowDepth = availableDepth / rows;
            const stackExtra = stackDepth(rowCards, rowDepth);
            const width = Math.min(
              bestWidth,
              shared || phone
                ? (availableWidth - gap * (rowCards.length - 1) - groupSpace) / rowUnits
                : Infinity,
              (rowDepth - (shared && !useUnitLane ? 0.08 : 0) - stackExtra) /
                Math.max(...rowCards.map((unit) => (sideways(unit) ? 1 : 1 / cardAspect(unit)))),
            );
            const rowWidth = rowUnits * width + gap * (rowCards.length - 1) + groupSpace;
            const rowLeft = phone
              ? zone.x - rowWidth / 2
              : shared
                ? zone.x < 0
                  ? zone.x + zone.width / 2 - innerPadding - rowWidth
                  : zone.x - zone.width / 2 + innerPadding
                : zone.x - zone.width / 2 + innerPadding;
            const before = slotFactors
              .slice(0, column)
              .reduce((sum, factor) => sum + factor * width + gap, 0);
            const side = sameTableSide(state, cardController(card), viewerId) ? 1 : -1;
            const cardDepth = sideways(card) ? width : width / aspect;
            return {
              card,
              attachmentStep: attachmentStep(rowDepth),
              markers: tabletopMarkers(card, state),
              entity: entityFor(card, state, card.face === "up"),
              id: card.id,
              zoneId: zone.id,
              x:
                rowLeft +
                (zone.x < 0 ? -moveSlot : moveSlot) +
                before +
                breaks.slice(0, column + 1).reduce((sum, n) => sum + n * groupGap, 0) +
                (slotFactors[column]! * width) / 2,
              z:
                zone.z +
                (shared
                  ? useUnitLane
                    ? // Anchor the visible stack, not its larger layout slot, to the outer edge.
                      side * (zone.depth / 2 - unitLaneEdgeSpace - (cardDepth + stackExtra) / 2)
                    : side * (dividerSpace + rowDepth * (row + 0.5))
                  : (row - (rows - 1) / 2) * rowDepth - (handClearance + innerBaseSpace) / 2) -
                stackExtra / 2,
              y: 0.08,
              width,
              aspect,
              artTile: artTile(card),
              turn: artTile(card) ? 0 : (-card.rotation * Math.PI) / 180,
              url:
                card.face === "down"
                  ? riftboundCardBack(def?.cardType, card.zone)
                  : boardTextureUrl(def?.imageUrl),
              concealed: card.face === "down",
              might: cardMight(card, def, state),
              mightFrame: mightFrameUrl(card.cardId, def?.imageUrl),
              mightAdjustment: cardMightAdjustment(card, def, state),
            };
          });
        })
        .flatMap((host) => [
          host,
          // Paint the deepest gear target first, so each visible edge can be clicked.
          ...(gearByHost.get(host.id) ?? [])
            .slice(0, 3)
            .map((gear, index): Placement => {
              const aspect = boardCardAspect(
                state.cardDefinitions[gear.cardId]?.imageUrl,
                744 / 1039,
                gear.face === "down",
                gear.token,
              );
              // Keep each gear inside the host's width and expose its bottom edge.
              const step = index + 1;
              const hostRested = !host.artTile && host.card.rotation % 180 === 90;
              const gearRested = gear.rotation % 180 === 90;
              const hostWidth = hostRested ? host.width / host.aspect : host.width;
              const hostDepth = hostRested ? host.width : host.width / host.aspect;
              const width =
                0.94 *
                Math.min(
                  gearRested ? hostWidth * aspect : hostWidth,
                  gearRested ? hostDepth : hostDepth * aspect,
                );
              const depth = gearRested ? width : width / aspect;
              return {
                ...host,
                artTile: false,
                aspect,
                width,
                card: gear,
                markers: tabletopMarkers(gear, state),
                id: gear.id,
                entity: entityFor(gear, state, gear.face === "up"),
                z: host.z + (hostDepth - depth) / 2 + host.attachmentStep * step,
                y: host.y - 0.012 * step,
                turn: (-gear.rotation * Math.PI) / 180,
                url:
                  gear.face === "down"
                    ? riftboundCardBack(state.cardDefinitions[gear.cardId]?.cardType, gear.zone)
                    : boardTextureUrl(state.cardDefinitions[gear.cardId]?.imageUrl),
                concealed: gear.face === "down",
                might: undefined,
                mightAdjustment: 0,
              };
            })
            .reverse(),
        ]),
    [
      state,
      zones,
      viewerId,
      compact,
      phone,
      openEdge,
      wide,
      entityFor,
      fieldEdgeSpace,
      sideFieldUnitLane,
      unitLaneEdgeSpace,
      localHandClearance,
      gearReveal,
      gearByHost,
      hiddenTarget,
      previewIntent,
      previewRotation,
      previewCard,
      boardInteraction?.formationRanks,
      boardInteraction?.movePlan,
      previewZone,
    ],
  );
  const placements = useMemo(
    () => arranged.filter((p) => p.id !== "preview:hidden-choice"),
    [arranged],
  );
  const ghost = arranged.find((p) => p.id === "preview:hidden-choice");
  const scrollingBases = useMemo(
    () =>
      zones.filter(
        (zone) =>
          !openEdge &&
          zone.zone === "base" &&
          placements.some(
            (p) =>
              p.zoneId === zone.id &&
              !p.card.attachedTo &&
              p.x + (p.card.rotation % 180 === 90 ? p.width / p.aspect : p.width) / 2 >
                zone.x + zone.width / 2 - (compact ? 0.07 : 0.175),
          ),
      ),
    [zones, placements, compact, openEdge],
  );
  const scenePlacements = useMemo(
    () => placements.filter((card) => !scrollingBases.some((zone) => zone.id === card.zoneId)),
    [placements, scrollingBases],
  );
  // Prepare the visible hand's board textures while the player considers a move.
  const sceneTextureUrls = [
    ...scenePlacements.map((placement) => placement.url),
    ...orderedZoneCards(state, viewerId, "hand")
      .filter((card) => card.face === "up" && card.cardId !== "hidden")
      .map((card) => boardTextureUrl(state.cardDefinitions[card.cardId]?.imageUrl)),
  ].filter(Boolean);
  const sceneContactIds = useMemo(
    () => (lost ? [] : scenePlacements.map((card) => card.id)),
    [lost, scenePlacements],
  );
  useBoardContactsReady(sceneContactIds);
  const move = (id: string, zone: Pick<RiftboundArenaZone, "ownerId" | "zone">) =>
    manual.move(id, zone.zone);
  const anchors = useMemo(
    () => arenaAnchors(zones, scenePlacements, layout.profile, layout.scale),
    [zones, scenePlacements, layout.profile, layout.scale],
  );
  const planZone = boardInteraction?.movePlan && zones.find((zone) => zone.zone === previewZone);
  const planBounds = planZone ? anchors[planZone.id] : undefined;
  const planUnits = planZone
    ? placements.filter(
        (card) =>
          card.zoneId === planZone.id &&
          !card.card.attachedTo &&
          sameTableSide(state, cardController(card.card), viewerId),
      )
    : [];
  const planTop = planUnits.length
    ? Math.min(...planUnits.map((card) => anchors[card.id]?.top ?? Infinity))
    : 0;
  const browsedCards = browsing
    ? arenaZoneCards(state, browsing.player, browsing.zone).map((card) =>
        entityFor(card, state, card.face === "up"),
      )
    : [];
  const browsedPile =
    browsing && (browsing.zone === "discard" || browsing.zone === "banished")
      ? ({ player: browsing.player, zone: browsing.zone } as const)
      : undefined;
  const chooseBrowsedCard = (entity: SimulatorEntity) => {
    if (entity.face === "hidden") return;
    if (boardInteraction?.onCard(entity.id)) setBrowsing(null);
    else setInspected(entity.id);
  };
  const currentDecisionOwner = boardInteraction ? boardInteraction.decisionOwner : decisionOwner;
  return (
    <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
      <div
        ref={mergedArenaRef}
        className="riftbound-arena"
        data-layout="rows"
        data-phone={phone || undefined}
        data-open-edge={openEdge || undefined}
        data-opening={openingStage || undefined}
        data-consent-pending={consentPending || undefined}
        data-decision-owner={
          !consentPending && currentDecisionOwner
            ? currentDecisionOwner === viewerId
              ? "local"
              : "opponent"
            : undefined
        }
        data-docked-identities={dockIdentities || undefined}
        data-board-profile={layout.profile.id}
        style={
          {
            "--rift-duration": `${baronDurationMs}ms`,
            "--opponent-band": `${layout.opponentBand}px`,
            "--board-width": `${arenaBounds.width}px`,
            "--edge-rail": `${layout.rect.left}px`,
            "--edge-end": `${(layout.profile.baseInset ?? 0) * layout.scale}px`,
            "--phone-end": `${openEdge ? layout.rect.left : (layout.profile.baseInset ?? 0) * layout.scale}px`,
            "--phone-base": `${layout.profile.rowDepth * layout.scale}px`,
            "--phone-divider": `${Math.min(44, layout.scale * 1.12)}px`,
            "--arena-height": `${arenaBounds.height}px`,
            "--base-bottom-inset": `${arenaBounds.height - layout.rect.top - layout.rect.height}px`,
            "--local-band": `${layout.localBand}px`,
            "--identity-local-band": `${layout.identityLocalBand}px`,
            "--identity-opponent-band": `${layout.identityOpponentBand}px`,
          } as CSSProperties
        }
        data-showdown-ui={boardInteraction?.showdownUi || undefined}
        data-motion={reduced ? "off" : "on"}
        tabIndex={0}
        aria-label={m.riftbound_board()}
        onContextMenu={(event) => {
          if (!isRiftboundBoardMenuTarget(event.target)) return;
          event.preventDefault();
          setFieldMenu(null);
          setBoardMenu({ x: event.clientX, y: event.clientY });
        }}
        onKeyDown={(event) => {
          if (
            (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) &&
            isRiftboundBoardMenuTarget(event.target)
          ) {
            event.preventDefault();
            const bounds = event.currentTarget.getBoundingClientRect();
            setBoardMenu({
              x: bounds.left + bounds.width / 2,
              y: bounds.top + bounds.height / 2,
            });
          }
        }}
        onPointerOverCapture={(event) => {
          const id =
            event.target instanceof Element
              ? (event.target.closest<HTMLElement>("[data-riftbound-card]")?.dataset
                  .riftboundCard ?? null)
              : null;
          manual.observeHover(id);
        }}
        onPointerDownCapture={(event) => manual.observePointerType(event.pointerType)}
        data-field-count={fieldCount}
        data-reduced-motion={reduced || undefined}
        data-animation-speed={settings.animationSpeed}
        data-targeting={manual.targeting || undefined}
        onClickCapture={(event) => {
          if (
            !["p", "e"].includes(manual.mode ?? "") ||
            disabled ||
            (event.target instanceof Element && event.target.closest(".riftbound-manual-tools"))
          )
            return;
          event.preventDefault();
          event.stopPropagation();
          const b = event.currentTarget.getBoundingClientRect();
          manual.signal(
            Math.max(0, Math.min(1, (event.clientX - b.left) / b.width)),
            Math.max(0, Math.min(1, (event.clientY - b.top) / b.height)),
          );
        }}
        data-compact={compact || undefined}
        data-portrait-tablet={portraitTablet || undefined}
        data-wide={wide || undefined}
        data-local-hand-empty={
          !Object.values(state.cards).some(
            (card) => card.ownerId === viewerId && card.zone === "hand",
          ) || undefined
        }
      >
        {state.players.length > 2 && (
          <label className="riftbound-seat-switch">
            {m.view_seat()}{" "}
            <select
              aria-label={m.viewed_seat_rail()}
              value={shownOpponent}
              onChange={(e) => setWatchedOpponent(e.currentTarget.value)}
            >
              {state.players
                .filter((id) => id !== viewerId)
                .map((id) => (
                  <option key={id} value={id}>
                    {id} · {state.teams?.[id] ?? "solo"}
                  </option>
                ))}
            </select>
          </label>
        )}
        {handDrag && (
          <RiftboundDragPreview motion={motion} reducedMotion={reduced}>
            {(id) => {
              const card = state.cards[id];
              if (!card) return null;
              const visible =
                looked(id) ||
                (card.zone === "hand"
                  ? card.ownerId === viewerId
                  : !["deck", "runeDeck"].includes(card.zone) && card.face === "up");
              return (
                <>
                  <CardFace
                    entity={entityFor(looked(id) ? { ...card, face: "up" } : card, state, visible)}
                    fill
                    as="div"
                    fullImageChrome="edge-to-edge"
                  />
                  <RiftboundAnnotations card={card} concealed={!visible} />
                  <RiftboundMightBadge
                    state={state}
                    card={card}
                    definition={state.cardDefinitions[card.cardId]}
                    concealed={!visible}
                  />
                </>
              );
            }}
          </RiftboundDragPreview>
        )}
        <PointerDragDropSurface
          id="riftbound-arena-dnd"
          resolveTouchRelease={phone}
          touchActivationConstraint={phone ? { distance: 10 } : { delay: 200, tolerance: 6 }}
          cancelKey={`${viewerId}:${disabled}:${state.manual?.branchId ?? "initial"}`}
          collisionDetection={(args) => {
            const source = state.cards[String(args.active.id).replace(/^(card|peek):/, "")];
            const collide = args.pointerCoordinates ? pointerWithin : rectIntersection;
            if (manualDrag && source?.id === dragGroup?.source) {
              const explicit = collide(args).filter(
                ({ id }) =>
                  (manualDrag.split && hiddenDropTarget(String(id))) ||
                  manualDrag.choices.some((choice) => choice.target === id),
              );
              if (explicit.length) return explicit;
            }
            if (boardInteraction) {
              // Geometry first: do not enumerate native commands for every unit on every move.
              const over = collide(args);
              if (phone) {
                const paging = over.filter((hit) => String(hit.id).startsWith("chain-page:"));
                if (paging.length) return paging;
                const explicit = over.filter((hit) => {
                  const choice = hiddenDropTarget(String(hit.id));
                  return choice && boardInteraction.splitHiddenDrop?.(choice.zone);
                });
                if (explicit.length) return explicit;
              }
              const hits = over.filter((hit) => boardInteraction.canDrop(String(hit.id)));
              const cards = hits.filter((hit) => String(hit.id).startsWith("attach:"));
              return cards.length ? cards : hits;
            }
            if (
              source &&
              state.cardDefinitions[source.cardId]?.cardType.toLowerCase().includes("gear")
            ) {
              const targets = args.droppableContainers.filter(
                (container) =>
                  String(container.id).startsWith("attach:") &&
                  String(container.id) !== "attach:" + source.id,
              );
              const hits = collide({ ...args, droppableContainers: targets });
              if (hits.length) return hits;
            }
            return collide({
              ...args,
              droppableContainers: args.droppableContainers.filter(
                (c) => !String(c.id).startsWith("attach:"),
              ),
            });
          }}
          decodeSource={(id) =>
            id.startsWith("card:") || id.startsWith("peek:") ? id.slice(5) : null
          }
          motion={motion}
          presentation="external"
          onDragStart={(id, event) => {
            if (id)
              setDragGroup({
                source: id,
                units: boardInteraction?.selectedIds.has(id)
                  ? new Set(boardInteraction.selectedIds)
                  : new Set([id]),
              });
            const handFace = id
              ? document.querySelector(
                  '[data-riftbound-card="' + CSS.escape(id) + '"] .riftbound-hand-face',
                )
              : null;
            if (id && handFace) {
              const { left, top, width, height } = handFace.getBoundingClientRect();
              motion.begin(id, { left, top, width, height });
            }
            if (id) boardInteraction?.onDragStart(id);
            setHandDrag(!!id && !scenePlacements.some((p) => p.id === id));
            setPeekDragging(String(event.active.id).startsWith("peek:"));
          }}
          onDragCancel={() => {
            setPeekDragging(false);
            if (!boardInteraction) setDragGroup(undefined);
            boardInteraction?.onDragCancel?.();
          }}
          renderOverlay={() => null}
          onDragEnd={(id, target, event) => {
            setPeekDragging(false);
            const ghost = id
              ? document
                  .querySelector('[data-riftbound-dragged-card="' + CSS.escape(id) + '"]')
                  ?.getBoundingClientRect()
              : undefined;
            const rect =
              ghost ?? event.active.rect.current.translated ?? event.active.rect.current.initial;
            const choice = target ? hiddenDropTarget(target) : undefined;
            if (boardInteraction) {
              const accepted =
                !!id &&
                !!target &&
                !target.startsWith("chain-page:") &&
                (phone
                  ? boardInteraction.onDrop(id, choice?.zone ?? target, {
                      intent: choice?.intent,
                      quickMove: true,
                    })
                  : boardInteraction.onDrop(id, target));
              // Staged moves already animate on the board; do not save a stale
              // base origin for the later native group action.
              if (accepted && id && state.cards[id]?.zone === "hand" && rect)
                captureDragSource?.(id, {
                  x: rect.left,
                  y: rect.top,
                  width: rect.width,
                  height: rect.height,
                });
              if (!accepted) boardInteraction.onDragCancel?.();
              return { kind: accepted ? "accepted" : "rejected" };
            }
            setDragGroup(undefined);
            if (manualDrag) {
              if (id !== dragGroup?.source) return { kind: "rejected" };
              const action = manualDrag.choices.find((option) => option.target === target);
              if (action) {
                action.run();
                return { kind: "accepted" };
              }
            }
            if (id && target?.startsWith("attach:")) {
              const targetId = target.slice(7);
              if (!state.cards[targetId] || targetId === id) return { kind: "rejected" };
              const source = state.cards[id]!,
                destination = state.cards[targetId]!;
              if (rect)
                captureDragSource?.(id, {
                  x: rect.left,
                  y: rect.top,
                  width: rect.width,
                  height: rect.height,
                });
              manual.send([
                ...(["deck", "runeDeck"].includes(source.zone)
                  ? [
                      {
                        kind: "move" as const,
                        sources: [{ id, zone: source.zone, locationId: cardLocation(source) }],
                        zone: destination.zone,
                        locationId: cardLocation(destination),
                        placement: "top" as const,
                        ready: true,
                        hidden: false,
                        keepAnnotations: false,
                      },
                    ]
                  : []),
                { kind: "attach", cardId: id, targetId },
              ]);
              setSelected(null);
              return { kind: "accepted" };
            }
            const zone =
              zones.find((z) => `zone:${z.id}` === (choice?.zone ?? target)) ??
              (
                [
                  "hand",
                  "runes",
                  "runeDeck",
                  "legend",
                  "champion",
                  "deck",
                  "discard",
                  "banished",
                ] as const
              )
                .map((zone) => ({ ownerId: viewerId, zone }))
                .find((zone) => target === `zone:${viewerId}:${zone.zone}`);
            if (id && zone && rect)
              captureDragSource?.(id, {
                x: rect.left,
                y: rect.top,
                width: rect.width,
                height: rect.height,
              });
            const moved =
              id && zone && (choice ? manualDrag?.place(zone.zone, choice.intent) : move(id, zone));
            return { kind: moved ? "accepted" : "rejected" };
          }}
        >
          {phone && boardInteraction?.chainDrops && (
            <RiftboundPhoneChain
              choose={boardInteraction.dragSource ? undefined : boardInteraction.onCard}
              cards={boardInteraction.chainDrops.flatMap((item) => {
                const card = state.cards[item.card];
                if (!card || card.face !== "up") return [];
                const local = item.controller === viewerId;
                return [
                  {
                    anchorId: `riftbound-pending:${item.id}`,
                    entity: entityFor(card, state, true),
                    target: item.target,
                    label: item.target
                      ? m.target_value1({ value1: cardName(card.cardId, state) ?? m.chain() })
                      : m.on_chain(),
                    ownerLabel: local ? m.you() : m.opponent(),
                    ownerTone: local ? "local" : "opponent",
                  },
                ];
              })}
            />
          )}
          {phone && !!dropChoices?.length && (
            <div className="riftbound-phone-drops">
              {dropSource?.zone === "runes" &&
                dropSource.face === "up" &&
                dropSource.cardId !== "hidden" && (
                  <strong>{cardName(dropSource.cardId, state)}</strong>
                )}
              {dropChoices.map(({ target, label }) => (
                <PointerDroppable key={target} id={target} data-phone-drop={target}>
                  <span>{label}</span>
                </PointerDroppable>
              ))}
            </div>
          )}
          <div className="riftbound-board" style={layout.rect} data-presentation-layer="table">
            <div className="riftbound-arena-scene">
              {/* Stable seat association is presentation only: this manual model has no location/controller binding. */}
              {zones
                .filter((zone) => zone.ownerId === "shared")
                .map((zone) => {
                  const owner = fieldOwner(zone.zone);
                  const card = battlefieldCard(state, zone.zone);
                  const environment = card ? battlefieldEnvironment(card.cardId) : undefined;
                  const bounds = anchors[zone.id];
                  return environment && bounds ? (
                    <BattlefieldEnvironment
                      key={`${zone.id}:${environment.slug}:${environment.version}:${environment.artwork?.[layout.profile.id]?.[0].src ?? "default"}`}
                      environment={environment}
                      profile={layout.profile.id}
                      mirrored={owner !== viewerId}
                      edge={fieldSide(zone.zone)}
                      arriving={!!baronArrival && zone.zone === "battlefieldThree"}
                      bounds={bounds}
                    />
                  ) : null;
                })}
              {zones
                .filter((zone) => zone.ownerId === "shared" && anchors[zone.id])
                .map((zone) => {
                  const bounds = anchors[zone.id]!;
                  const rowBounds = (local: boolean) =>
                    placements
                      .filter(
                        (card) =>
                          card.zoneId === zone.id &&
                          sameTableSide(state, cardController(state.cards[card.id]!), viewerId) ===
                            local,
                      )
                      .flatMap((card) => (anchors[card.id] ? [anchors[card.id]!] : []));
                  const upper = rowBounds(false),
                    lower = rowBounds(true);
                  // Center the separator in the free space between the two card rows.
                  const upperEdge = upper.length
                    ? Math.max(...upper.map((card) => card.top + card.height))
                    : undefined;
                  const lowerEdge = lower.length
                    ? Math.min(...lower.map((card) => card.top))
                    : undefined;
                  const divider =
                    upperEdge !== undefined && lowerEdge !== undefined && upperEdge < lowerEdge
                      ? (upperEdge + lowerEdge) / 2 - bounds.top
                      : bounds.height / 2;
                  return (
                    <BattlefieldFrame
                      key={`surface:${zone.id}`}
                      bounds={bounds}
                      divider={divider}
                      combatActive={boardInteraction?.combat?.zone === zone.id}
                      showCombatLabel={phone}
                      edge={fieldSide(zone.zone)}
                      arriving={!!baronArrival && zone.zone === "battlefieldThree"}
                      active={fieldStatus(zone.zone)}
                    >
                      {boardInteraction?.damagePreview &&
                        boardInteraction.combat?.zone === zone.id && (
                          <span className="sr-only">{m.preview()}</span>
                        )}
                    </BattlefieldFrame>
                  );
                })}
              {/* The identity artwork sits below the transparent unit canvas. Its
              interaction target remains in the overlay, beneath unit targets. */}
              {!phone &&
                zones
                  .filter((zone) => zone.ownerId === "shared" && anchors[zone.id])
                  .map((zone) => {
                    const card = battlefieldCard(state, zone.zone);
                    const bounds = anchors[zone.id]!;
                    return card ? (
                      <div
                        key={`identity-art:${zone.id}`}
                        className="riftbound-field-information riftbound-field-artwork"
                        data-baron-arrival={
                          (!!baronArrival && zone.zone === "battlefieldThree") || undefined
                        }
                        data-side={fieldSide(zone.zone)}
                        aria-hidden="true"
                        style={bounds}
                      >
                        <div className="riftbound-field-summary">
                          <div className="riftbound-field-identity">
                            <div className="riftbound-field-card-tab">
                              <div className="riftbound-field-thumbnail">
                                <CardFace
                                  entity={entityFor(card, state, card.face === "up")}
                                  fill
                                  as="div"
                                  fullImageChrome="edge-to-edge"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null;
                  })}
              {!phone &&
                zones
                  .filter((zone) => zone.ownerId === "shared" && anchors[zone.id])
                  .map((zone) =>
                    ["play", "battlefieldTwo", "battlefieldThree"].includes(zone.zone) ? (
                      <div
                        key={`field-text:${zone.id}`}
                        className="riftbound-field-information riftbound-field-artwork"
                        data-side={fieldSide(zone.zone)}
                        data-unit-lane={(zone.x !== 0 && sideFieldUnitLane) || undefined}
                        style={anchors[zone.id]}
                      >
                        <BattlefieldText
                          state={state}
                          zone={
                            zone.zone === "play"
                              ? "play"
                              : zone.zone === "battlefieldTwo"
                                ? "battlefieldTwo"
                                : "battlefieldThree"
                          }
                        />
                      </div>
                    ) : null,
                  )}
              <BaronRift arrival={baronArrival} bounds={anchors["shared:battlefieldThree"]} />
              <TabletopCanvas
                key={retry}
                // Small card faces need 2× sampling on desktop as well as compact boards.
                // Keep the render budget bounded, including on high-density screens.
                dpr={2}
                shadows
                orthographic
                camera={{ manual: true, position: [0, 20, 0], near: 0.1, far: 100 }}
                onUnavailable={() => setLost(true)}
                fallback={<UnavailableBoard />}
              >
                <ArenaScene
                  profile={layout.profile}
                  placements={scenePlacements}
                  textureUrls={sceneTextureUrls}
                  actionState={boardInteraction?.actionState}
                  zones={zones}
                  selected={boardInteraction?.selectedIds ?? new Set(selected ? [selected] : [])}
                  hovered={boardInteraction?.showdownUi ? null : hovered}
                  motion={motion}
                  dragGroup={dragGroup}
                  statusDocks={statusDocks}
                  pixelScale={layout.scale}
                  reduced={reduced}
                  animationDuration={animationDuration}
                  retry={retry}
                  hiddenCards={transferringCards}
                  baronArrival={baronArrival}
                />
              </TabletopCanvas>
              <div className="riftbound-arena-targets">
                {!phone && boardInteraction?.movePlan && planZone && planBounds && (
                  <section
                    className="riftbound-formation-confirm"
                    aria-label={m.staged_move()}
                    style={{
                      left:
                        planZone.x < 0
                          ? planBounds.left + planBounds.width - 100
                          : planBounds.left + 14,
                      top: planTop + 8,
                    }}
                  >
                    <Tooltip label={m.drag_more_units_here_or_drag_a_unit_back_to()} withinPortal>
                      <RiftboundPrimaryButton
                        disabled={boardInteraction.movePlan.disabled}
                        aria-label={m.confirm_staged_move_value1({
                          value1: boardInteraction.movePlan.count,
                        })}
                        onClick={boardInteraction.movePlan.confirm}
                      >
                        <span>{m.confirm()}</span>
                        <RiftboundUnitCount count={boardInteraction.movePlan.count} />
                      </RiftboundPrimaryButton>
                    </Tooltip>
                    <button
                      className="riftbound-formation-cancel"
                      disabled={boardInteraction.movePlan.disabled}
                      onClick={boardInteraction.movePlan.cancel}
                    >
                      {m.cancel_move()}
                    </button>
                  </section>
                )}
                {ghost && (
                  <div
                    aria-hidden="true"
                    className="riftbound-hidden-ghost"
                    style={arenaAnchors([], [ghost], layout.profile, layout.scale)[ghost.id]}
                  >
                    {ghost.concealed ? (
                      <img src={ghost.url} alt="" />
                    ) : (
                      <div
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          width: ghost.width * layout.scale,
                          height: (ghost.width / ghost.aspect) * layout.scale,
                          transform: `translate(-50%, -50%) rotate(${ghost.card.rotation}deg)`,
                        }}
                      >
                        <BaseCardFace placement={ghost} />
                      </div>
                    )}
                  </div>
                )}
                {zones
                  .filter((zone) => zone.zone !== "battlefields")
                  .map((zone) => {
                    const dropLabel = boardInteraction?.dropLabel?.(`zone:${zone.id}`);
                    const split =
                      phone &&
                      zone.ownerId === "shared" &&
                      (manualDrag?.split || boardInteraction?.splitHiddenDrop?.(`zone:${zone.id}`));
                    const canMove =
                      boardInteraction?.canDrop(`zone:${zone.id}`) ??
                      (!!selected &&
                        !disabled &&
                        (zone.ownerId === "shared" || zone.ownerId === viewerId));
                    return (
                      anchors[zone.id] && (
                        <PointerDroppable
                          key={zone.id}
                          id={`zone:${zone.id}`}
                          disabled={
                            boardInteraction
                              ? !canMove
                              : disabled || (zone.ownerId !== "shared" && zone.ownerId !== viewerId)
                          }
                          className="riftbound-arena-zone"
                          data-zone={zone.zone}
                          data-decision-zone={zone.id}
                          data-riftbound-card={
                            phone && zone.ownerId === "shared"
                              ? battlefieldCard(state, zone.zone)?.id
                              : undefined
                          }
                          data-hidden-destination={
                            hiddenTarget === `zone:${zone.id}` ? hiddenTarget : undefined
                          }
                          onMouseEnter={() => {
                            if (zone.ownerId === "shared") manual.setActiveField(zone.zone);
                          }}
                          onContextMenu={(event) => {
                            event.stopPropagation();
                            if (
                              boardInteraction ||
                              state.runtimeProfile === "automated-hosted" ||
                              zone.ownerId !== "shared"
                            ) {
                              event.preventDefault();
                              setFieldMenu(null);
                              setBoardMenu({ x: event.clientX, y: event.clientY });
                              return;
                            }
                            if (!disabled && zone.ownerId === "shared") {
                              event.preventDefault();
                              setSelected(null);
                              manual.setActiveField(zone.zone);
                              setFieldMenu({
                                field: zone.zone,
                                x: event.clientX,
                                y: event.clientY,
                              });
                            }
                          }}
                          style={anchors[zone.id]}
                        >
                          {({ isOver }) =>
                            split ? (
                              <div className="riftbound-hidden-split">
                                {(["play", "hide"] as const).map((intent) => (
                                  <PointerDroppable key={intent} id={`${intent}:zone:${zone.id}`}>
                                    <span>{intent === "hide" ? m.hide_here() : m.play_here()}</span>
                                  </PointerDroppable>
                                ))}
                              </div>
                            ) : canMove || isOver ? (
                              <button
                                type="button"
                                className={isOver ? "is-over" : canMove ? "is-destination" : ""}
                                aria-label={
                                  canMove
                                    ? boardInteraction
                                      ? m.choose_label({ label: zone.label })
                                      : m.move_selected_card_to_label({ label: zone.label })
                                    : zone.label
                                }
                                disabled={!canMove}
                                onClick={
                                  canMove
                                    ? () => {
                                        if (boardInteraction)
                                          boardInteraction.onZone(`zone:${zone.id}`);
                                        else if (selected) move(selected, zone);
                                      }
                                    : undefined
                                }
                              >
                                {dropLabel ? (
                                  <span className="riftbound-hidden-drop-label">{dropLabel}</span>
                                ) : canMove && boardInteraction?.locationLabel ? (
                                  <span className="riftbound-location-verb">
                                    {boardInteraction.locationLabel}
                                  </span>
                                ) : null}
                              </button>
                            ) : null
                          }
                        </PointerDroppable>
                      )
                    );
                  })}
                {zones
                  .filter((zone) => zone.ownerId === "shared" && anchors[zone.id])
                  .map((zone) => {
                    const owner = fieldOwner(zone.zone);
                    if (
                      !owner ||
                      !["play", "battlefieldTwo", "battlefieldThree"].includes(zone.zone)
                    )
                      return null;
                    const bounds = anchors[zone.id]!;
                    return (
                      <div
                        key={zone.id}
                        className="riftbound-field-information"
                        data-active={fieldStatus(zone.zone) ? true : undefined}
                        data-combat-active={boardInteraction?.combat?.zone === zone.id || undefined}
                        data-clash-active={clashZone === zone.id || undefined}
                        data-clash-short={
                          (clashZone === zone.id && anchors[zone.id]!.height < 200) || undefined
                        }
                        data-baron-arrival={
                          (!!baronArrival && zone.zone === "battlefieldThree") || undefined
                        }
                        data-side={fieldSide(zone.zone)}
                        data-unit-lane={(zone.x !== 0 && sideFieldUnitLane) || undefined}
                        style={bounds}
                      >
                        <BattlefieldSummary
                          phone={phone}
                          state={state}
                          owner={owner}
                          viewerId={viewerId}
                          zone={
                            zone.zone === "battlefieldThree"
                              ? "battlefieldThree"
                              : zone.zone === "battlefieldTwo"
                                ? "battlefieldTwo"
                                : "play"
                          }
                          selected={selected}
                          disabled={disabled}
                          onSelect={setSelected}
                          onGesture={gesture}
                          onInspect={setInspected}
                          boardInteraction={boardInteraction}
                          onBrowse={() =>
                            setBrowsing({
                              player: owner,
                              zone: "battlefields",
                              label: m.battlefield_cards(),
                            })
                          }
                        />
                        {!phone && combat && clashZone === zone.id && (
                          <RiftboundClashLine
                            combat={combat}
                            viewerId={viewerId}
                            controls={boardInteraction?.damageBoardControls}
                            anchors={anchors}
                          />
                        )}
                      </div>
                    );
                  })}
                {zones
                  .filter((zone) => !openEdge && zone.zone === "base" && anchors[zone.id])
                  .map((zone) => {
                    const bounds = anchors[zone.id]!;
                    const rowRight = Math.max(
                      bounds.left,
                      ...placements
                        .filter((card) => card.zoneId === zone.id)
                        .flatMap((card) =>
                          anchors[card.id]
                            ? [anchors[card.id]!.left + anchors[card.id]!.width]
                            : [],
                        ),
                    );
                    const centerTotals =
                      !phone &&
                      (compact ||
                        scrollingBases.includes(zone) ||
                        rowRight + 104 > bounds.left + bounds.width);
                    return (
                      <div
                        key={`totals:${zone.id}`}
                        className="riftbound-base-information"
                        data-centered={centerTotals || undefined}
                        style={{
                          ...bounds,
                          left: phone
                            ? bounds.left + bounds.width + 2
                            : centerTotals
                              ? bounds.left + bounds.width / 2
                              : rowRight + 8,
                          width: 0,
                        }}
                      >
                        <RiftboundZoneTotals
                          state={state}
                          player={zone.ownerId}
                          viewerId={viewerId}
                          zone="base"
                        />
                      </div>
                    );
                  })}
                {correction?.enabled &&
                  zones
                    .filter(
                      (zone) =>
                        (zone.ownerId === "shared" ||
                          (zone.ownerId === viewerId && zone.zone === "base")) &&
                        anchors[zone.id],
                    )
                    .map((zone) => {
                      const location: Location | undefined =
                        zone.zone === "base"
                          ? viewerId === "p1"
                            ? "p1:base"
                            : viewerId === "p2"
                              ? "p2:base"
                              : undefined
                          : zone.zone === "play"
                            ? "battlefield:0"
                            : zone.zone === "battlefieldTwo"
                              ? "battlefield:1"
                              : zone.zone === "battlefieldThree"
                                ? "battlefield:2"
                                : undefined;
                      return location ? (
                        <div
                          key={`token-control:${zone.id}`}
                          className="riftbound-token-anchor"
                          data-edge={zone.ownerId === "shared" ? fieldSide(zone.zone) : "left"}
                          style={anchors[zone.id]}
                        >
                          <RiftboundTokenControl
                            state={state}
                            viewerId={viewerId}
                            location={location}
                            label={zone.zone === "base" ? "your base" : zone.label}
                            correction={correction}
                          />
                        </div>
                      ) : null;
                    })}
                {scrollingBases.map(
                  (zone) =>
                    anchors[zone.id] && (
                      <div
                        key={`scroll:${zone.id}`}
                        className="riftbound-base-scroll-shell"
                        style={{
                          top: anchors[zone.id]!.top - 8,
                          height: anchors[zone.id]!.height + 8,
                          left: anchors[zone.id]!.left,
                          width: anchors[zone.id]!.width,
                        }}
                      >
                        <div
                          className="riftbound-base-scroll"
                          aria-label={m.label_cards({ label: zone.label })}
                        >
                          <div
                            className="riftbound-base-scroll-content"
                            style={{
                              width:
                                Math.max(
                                  ...placements
                                    .filter((p) => p.zoneId === zone.id)
                                    .map(
                                      (p) =>
                                        (p.x -
                                          zone.x +
                                          zone.width / 2 +
                                          (p.card.rotation % 180 === 90
                                            ? p.width / p.aspect
                                            : p.width) /
                                            2) *
                                        layout.scale,
                                    ),
                                ) + 8,
                            }}
                          >
                            {placements
                              .filter((p) => p.zoneId === zone.id)
                              .map((p) => {
                                const card = p.card;
                                const rested = card.rotation % 180 === 90;
                                const width =
                                  (rested ? p.width / p.aspect : p.width) * layout.scale;
                                const height =
                                  (rested ? p.width : p.width / p.aspect) * layout.scale;
                                return (
                                  <PointerDroppable
                                    key={card.id}
                                    id={"attach:" + card.id}
                                    disabled={
                                      boardInteraction
                                        ? boardInteraction.selectedIds.size === 0
                                        : disabled ||
                                          cardController(card) !== viewerId ||
                                          !(
                                            card.animationOverride?.cardType ??
                                            state.cardDefinitions[card.cardId]?.cardType ??
                                            ""
                                          )
                                            .toLowerCase()
                                            .endsWith("unit")
                                    }
                                    style={{
                                      position: "absolute",
                                      left:
                                        (p.x - zone.x + zone.width / 2) * layout.scale - width / 2,
                                      top:
                                        (p.z - zone.z + zone.depth / 2) * layout.scale -
                                        height / 2 +
                                        8,
                                      width,
                                      height,
                                      zIndex: card.attachedTo ? Math.round(p.y * 1000) : 100,
                                      opacity: transferringCards.has(card.id) ? 0 : 1,
                                    }}
                                  >
                                    <RiftboundCardTarget
                                      id={`card:${card.id}`}
                                      inspectable={card.face === "up"}
                                      disabled={
                                        boardInteraction
                                          ? !boardInteraction.canDrag(card.id)
                                          : disabled || cardController(card) !== viewerId
                                      }
                                      transformBehavior="overlay-only"
                                      className="riftbound-base-scroll-card"
                                      data-activation={boardInteraction?.activationLabel?.(card.id)}
                                      data-action-state={boardInteraction?.actionState(card.id)}
                                      aria-description={
                                        boardInteraction?.markFor?.(card.id) ??
                                        actionStateDescription(
                                          boardInteraction?.actionState(card.id),
                                        )
                                      }
                                      data-native-selected={
                                        boardInteraction?.selectedIds.has(card.id) || undefined
                                      }
                                      data-choice-mark={boardInteraction?.markFor?.(card.id)}
                                      data-choice-verb={
                                        boardInteraction?.candidateIds.has(card.id)
                                          ? boardInteraction.candidateLabel
                                          : undefined
                                      }
                                      data-native-candidate={
                                        boardInteraction?.candidateIds.has(card.id) || undefined
                                      }
                                      aria-label={
                                        card.face === "up"
                                          ? cardName(card.cardId, state)
                                          : m.hidden_card()
                                      }
                                      data-selected={selected === card.id || undefined}
                                      onClick={(event) => gesture(card.id, event)}
                                      onDoubleClick={() =>
                                        card.face === "up" && setInspected(card.id)
                                      }
                                      onContextMenu={(event) => {
                                        event.preventDefault();
                                        gesture(card.id, event, true);
                                      }}
                                      onKeyDownCapture={(event) => {
                                        if (event.key === "Enter") {
                                          event.preventDefault();
                                          if (boardInteraction && !event.shiftKey) {
                                            gesture(card.id, event);
                                          } else if (
                                            event.shiftKey ||
                                            disabled ||
                                            card.ownerId !== viewerId
                                          ) {
                                            if (card.face === "up") setInspected(card.id);
                                          } else setSelected(card.id);
                                        }
                                      }}
                                    >
                                      <div
                                        style={{
                                          position: "absolute",
                                          left: "50%",
                                          top: "50%",
                                          width: p.width * layout.scale,
                                          height: (p.width / p.aspect) * layout.scale,
                                          transform: `translate(-50%, -50%) rotate(${card.rotation}deg)`,
                                        }}
                                      >
                                        <CardMarkers card={card} state={state} />
                                        <RiftboundAnnotations
                                          showCombatMarkers={false}
                                          card={card}
                                          concealed={card.face !== "up"}
                                        />
                                        <BaseCardFace placement={p} />
                                        {card.attachedTo &&
                                          !p.concealed &&
                                          p.entity.face === "public" && (
                                            <BaseGearTitle
                                              placement={p}
                                              pixelScale={layout.scale}
                                            />
                                          )}
                                        <RiftboundMightBadge
                                          state={state}
                                          card={card}
                                          definition={state.cardDefinitions[card.cardId]}
                                          concealed={card.face !== "up"}
                                        />
                                      </div>
                                    </RiftboundCardTarget>
                                    {attachedTargets(
                                      p,
                                      (p.x + layout.profile.width / 2) * layout.scale - width / 2,
                                      width,
                                    )}
                                  </PointerDroppable>
                                );
                              })}
                          </div>
                        </div>
                        <button
                          className="riftbound-base-expand"
                          onClick={() =>
                            setBrowsing({ player: zone.ownerId, zone: "base", label: zone.label })
                          }
                          aria-label={m.expand_label({ label: zone.label })}
                        >
                          ↗
                        </button>
                      </div>
                    ),
                )}
                {scenePlacements.map((p) => (
                  <div
                    key={`status:${p.id}`}
                    className="riftbound-status-dock"
                    ref={(node) => {
                      if (node) statusDocks.set(p.id, node);
                      else statusDocks.delete(p.id);
                    }}
                    role="group"
                    aria-label={m.value1_status({ value1: p.entity.title })}
                  >
                    {p.artTile && (
                      <div
                        className="riftbound-art-tile"
                        data-portrait={p.aspect < 1.25 || undefined}
                        aria-hidden="true"
                        data-exhausted={p.card.rotation % 180 === 90 || undefined}
                        style={{
                          width: p.width * layout.scale,
                          height: (p.width * layout.scale) / p.aspect,
                        }}
                      >
                        {p.might !== undefined && (
                          <b data-might-number={p.id} data-modified={Math.sign(p.mightAdjustment)}>
                            {p.might}
                          </b>
                        )}
                        {p.card.rotation % 180 === 90 && <RotateCw strokeWidth={2.6} />}
                      </div>
                    )}
                    {!p.artTile && p.might !== undefined && !p.concealed && (
                      <span
                        aria-hidden="true"
                        data-might-number={p.id}
                        style={{
                          position: "absolute",
                          left: sceneMightNumberPosition(p.aspect).x * p.width * layout.scale,
                          top: sceneMightNumberPosition(p.aspect).y * p.width * layout.scale,
                        }}
                      />
                    )}
                    {sceneMarkerBoxes(
                      p.markers,
                      p.aspect,
                      p.width * layout.scale,
                      boardInteraction?.damageBadges?.has(p.id)
                        ? p.artTile
                          ? 0
                          : p.card.rotation
                        : undefined,
                    ).map(({ marker, x, y, width, height }) => {
                      const pixels = p.width * layout.scale;
                      const bounds = {
                        left: (x - width / 2) * pixels,
                        top: (-y - height / 2) * pixels,
                        width: width * pixels,
                        height: height * pixels,
                      };
                      return (
                        <Tooltip
                          key={marker.id}
                          label={
                            <CardMarkerDescription
                              marker={marker}
                              rulesText={cardMarkerRulesText(p.card, state)}
                            />
                          }
                          multiline
                          maw={280}
                          withinPortal
                          openDelay={180}
                          offset={26}
                          color="#14252f"
                          events={{ hover: true, focus: true, touch: true }}
                        >
                          <button
                            type="button"
                            aria-label={marker.label}
                            className="riftbound-scene-marker-target"
                            style={bounds}
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                            onDoubleClick={(event) => event.stopPropagation()}
                          >
                            <CardStatusIcon marker={marker} />
                          </button>
                        </Tooltip>
                      );
                    })}
                  </div>
                ))}
                {scenePlacements.map(
                  (p) =>
                    anchors[p.id] &&
                    !(phone && p.card.attachedTo) && (
                      <PointerDroppable
                        key={p.id}
                        id={"attach:" + p.id}
                        disabled={
                          boardInteraction
                            ? boardInteraction.selectedIds.size === 0
                            : disabled ||
                              cardController(state.cards[p.id]!) !== viewerId ||
                              !(
                                state.cards[p.id]?.animationOverride?.cardType ??
                                state.cardDefinitions[state.cards[p.id]!.cardId]?.cardType ??
                                ""
                              )
                                .toLowerCase()
                                .endsWith("unit")
                        }
                        className="riftbound-card-drop-target"
                        data-compact-face={
                          (!p.concealed && !!boardArtworkCrop(p.entity.imageUrl, p.card.token)) ||
                          undefined
                        }
                        style={{
                          ...anchors[p.id],
                          zIndex: state.cards[p.id]?.attachedTo ? 0 : 1,
                          visibility: baronArrival?.cardId === p.id ? "hidden" : undefined,
                        }}
                      >
                        <RiftboundCardTarget
                          inspectable={state.cards[p.id]?.cardId !== "hidden"}
                          id={`card:${p.id}`}
                          transformBehavior="overlay-only"
                          disabled={
                            boardInteraction
                              ? !boardInteraction.canDrag(p.id)
                              : disabled || cardController(state.cards[p.id]!) !== viewerId
                          }
                          className="riftbound-arena-card-target"
                          onInspectHold={
                            (phone ||
                              (boardInteraction?.damagePreview &&
                                boardInteraction.candidateIds.has(p.id))) &&
                            canInspectTabletopCard(state.cards[p.id], viewerId, state)
                              ? () => setInspected(p.id)
                              : undefined
                          }
                          data-activation={boardInteraction?.activationLabel?.(p.id)}
                          data-action-state={boardInteraction?.actionState(p.id)}
                          aria-description={
                            boardInteraction?.markFor?.(p.id) ??
                            boardInteraction?.activationLabel?.(p.id) ??
                            actionStateDescription(boardInteraction?.actionState(p.id))
                          }
                          data-portrait={(p.artTile && p.aspect < 1.25) || undefined}
                          data-gear-count={phone ? gearByHost.get(p.id)?.length : undefined}
                          data-native-selected={
                            (!boardInteraction?.damagePreview &&
                              boardInteraction?.selectedIds.has(p.id)) ||
                            undefined
                          }
                          data-native-candidate={
                            (!boardInteraction?.damagePreview &&
                              boardInteraction?.candidateIds.has(p.id)) ||
                            undefined
                          }
                          data-target-step={phone ? boardInteraction?.targetingStep : undefined}
                          data-target-number={
                            phone ? boardInteraction?.targetNumber?.(p.id) : undefined
                          }
                          data-choice-mark={boardInteraction?.markFor?.(p.id)}
                          data-choice-verb={
                            boardInteraction?.candidateIds.has(p.id)
                              ? boardInteraction.candidateLabel
                              : undefined
                          }
                          data-damage-preview={boardInteraction?.damagePreview || undefined}
                          data-damage-lethal={
                            boardInteraction?.damageBadges?.get(p.id)?.defeat === "yes" || undefined
                          }
                          data-damage-changeable={
                            (boardInteraction?.damagePreview &&
                              boardInteraction.candidateIds.has(p.id)) ||
                            undefined
                          }
                          aria-pressed={
                            boardInteraction?.damageBadges?.has(p.id)
                              ? boardInteraction.damageBadges.get(p.id)?.defeat === "yes"
                              : undefined
                          }
                          title={
                            boardInteraction?.damageBadges?.has(p.id)
                              ? `${boardInteraction.damageBadges.get(p.id)?.text} · ${boardInteraction.damageBadges.get(p.id)?.detail}${
                                  !boardInteraction.candidateIds.has(p.id)
                                    ? boardInteraction.damageBadges.get(p.id)?.defeat === "yes"
                                      ? " · Always defeated in this combat"
                                      : " · This damage outcome cannot change"
                                    : " · Click to change the outcome"
                                }`
                              : p.card.hiddenAt
                                ? undefined
                                : p.markers.map((marker) => marker.label).join(" · ") || undefined
                          }
                          style={{ inset: 0, width: "100%", height: "100%" }}
                          aria-label={
                            p.concealed
                              ? m.hidden_card()
                              : `${cardName(state.cards[p.id]!.cardId, state)}, ${state.cards[p.id]!.rotation % 180 === 90 ? "exhausted" : "ready"}`
                          }
                          onMouseEnter={() => setHovered(p.id)}
                          onMouseLeave={() => setHovered(null)}
                          onFocus={() => setHovered(p.id)}
                          onBlur={() => setHovered(null)}
                          onClick={(event) => gesture(p.id, event)}
                          onContextMenu={(event) => {
                            event.preventDefault();
                            gesture(p.id, event, true);
                          }}
                          onDoubleClick={() => !p.concealed && setInspected(p.id)}
                          onKeyDownCapture={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              event.stopPropagation();
                              if (boardInteraction && !event.shiftKey) {
                                gesture(p.id, event);
                              } else if (
                                !p.concealed &&
                                (event.shiftKey ||
                                  disabled ||
                                  state.cards[p.id]?.ownerId !== viewerId)
                              )
                                setInspected(p.id);
                              else if (!disabled && state.cards[p.id]?.ownerId === viewerId)
                                setSelected(p.id);
                            }
                            if (event.key === "Escape") setSelected(null);
                          }}
                        >
                          {phone && boardInteraction?.splitDamage && (
                            <RiftboundSplitBadge
                              allocation={boardInteraction.splitDamage.get(p.id)}
                            />
                          )}
                          <RiftboundAnnotations
                            showCombatMarkers={false}
                            card={state.cards[p.id]!}
                            concealed={p.concealed}
                          />
                          {p.might !== undefined && (
                            <span className="sr-only">
                              {p.might} {m.might()}
                            </span>
                          )}
                          <span className="sr-only">
                            {p.concealed
                              ? m.hidden_card()
                              : cardName(state.cards[p.id]!.cardId, state)}
                          </span>
                        </RiftboundCardTarget>
                        {attachedTargets(p, anchors[p.id]!.left, anchors[p.id]!.width)}
                        {boardInteraction?.damageBoardControls &&
                          boardInteraction.damageOrderPositions?.has(p.id) &&
                          !p.concealed && (
                            <RiftboundDamageRank
                              id={p.id}
                              label={
                                boardInteraction.damageBadges?.get(p.id)?.unitLabel ??
                                cardName(state.cards[p.id]!.cardId, state)
                              }
                              positions={boardInteraction.damageOrderPositions}
                              pickState={
                                boardInteraction.damageBoardControls.progress?.autoAssigned === p.id
                                  ? "auto"
                                  : boardInteraction.damageBoardControls.progress?.assigned.includes(
                                        p.id,
                                      )
                                    ? "picked"
                                    : "pending"
                              }
                              disabled={boardInteraction.damageBoardControls.editingDisabled}
                              moveToPosition={boardInteraction.damageBoardControls.moveToPosition}
                            />
                          )}
                        {p.card.hiddenAt &&
                          p.concealed &&
                          hovered === p.id &&
                          p.card.ownerId === viewerId &&
                          canInspectTabletopCard(p.card, viewerId, state) && (
                            <div className="riftbound-private-card-face">
                              <BaseCardFace
                                placement={{
                                  ...p,
                                  concealed: false,
                                  entity: entityFor({ ...p.card, face: "up" }, state),
                                }}
                              />
                              <span className="riftbound-private-card-label">
                                {m.hidden()}
                                <span className="sr-only"> {m.only_visible_to_you()}</span>
                              </span>
                            </div>
                          )}
                        {boardInteraction?.damageBadges?.get(p.id) && (
                          <RiftboundDamagePreview
                            name={
                              boardInteraction.damageBadges.get(p.id)?.unitLabel ??
                              cardName(state.cards[p.id]!.cardId, state)
                            }
                            preview={boardInteraction.damageBadges.get(p.id)!}
                          />
                        )}
                      </PointerDroppable>
                    ),
                )}
              </div>
            </div>
          </div>
          <div
            className="riftbound-board-rows"
            style={
              {
                top: layout.rect.top,
                height: layout.rect.height,
                gridTemplateRows: `${layout.profile.rowDepth}fr ${layout.profile.fieldDepth}fr ${layout.profile.rowDepth}fr`,
                "--rail-top-inset": `${Math.min((layout.profile.rowDepth * layout.scale) / 3, layout.handOverlap + 12)}px`,
                "--base-row-height": `${layout.profile.rowDepth * layout.scale}px`,
              } as CSSProperties
            }
          >
            <div className="riftbound-battlefield-row" aria-hidden="true" />
            {railPlayers.map((player) => (
              <section
                key={player}
                className={`riftbound-base-row ${player === viewerId ? "is-local" : "is-rival"}`}
                aria-label={
                  player === viewerId
                    ? m.your_base_and_resources()
                    : m.opponent_base_and_resources()
                }
              >
                <RiftboundRuneArea
                  openEdge={openEdge}
                  boardInteraction={boardInteraction}
                  phone={phone}
                  key={`runes:${player}`}
                  state={state}
                  player={player}
                  local={player === viewerId}
                  disabled={disabled}
                  readOnly={readOnly}
                  animateReadOnly={animateReadOnly}
                  selected={selected}
                  onSelect={setSelected}
                  onGesture={gesture}
                  onInspect={setInspected}
                  dispatch={dispatch}
                  audioManaged
                />
                <div
                  key={`piles:${player}`}
                  className={`riftbound-resource-piles ${player === viewerId ? "is-local" : "is-rival"}`}
                >
                  {openEdge && (
                    <div className="riftbound-base-information">
                      <RiftboundZoneTotals
                        state={state}
                        player={player}
                        viewerId={viewerId}
                        zone="base"
                        grouped
                      />
                    </div>
                  )}
                  {(["deck", "discard", "banished"] as const)
                    .filter(
                      (zone) =>
                        zone !== "banished" ||
                        selected ||
                        (state.zoneOrder[player + ":banished"]?.length ?? 0) > 0,
                    )
                    .map((zone) => (
                      <RiftboundCardZone
                        key={zone}
                        grouped={openEdge}
                        boardInteraction={boardInteraction}
                        state={state}
                        player={player}
                        zone={zone}
                        label={
                          {
                            legend: m.legend(),
                            champion: m.champion(),
                            deck: m.main_deck(),
                            discard: m.trash(),
                            banished: m.banished(),
                          }[zone]
                        }
                        local={player === viewerId}
                        disabled={disabled}
                        selected={selected}
                        onSelect={setSelected}
                        onGesture={gesture}
                        onInspect={setInspected}
                        onMove={() => selected && move(selected, { ownerId: player, zone })}
                        onBrowse={() =>
                          setBrowsing({
                            player,
                            zone,
                            label: `${player === viewerId ? m.your() : m.opponent()} ${{ legend: m.legend(), champion: m.champion(), deck: m.main_deck(), discard: m.trash(), banished: m.banished() }[zone]}`,
                          })
                        }
                      />
                    ))}
                </div>
              </section>
            ))}
          </div>
          <div className="riftbound-player-bands" data-presentation-layer="interaction">
            {railPlayers.map((player) => (
              <section
                key={player}
                className={`riftbound-player-band ${player === viewerId ? "is-local" : "is-rival"}`}
                aria-label={
                  player === viewerId ? m.your_hand_and_identity() : m.opponent_hand_and_identity()
                }
              >
                <Motion.div
                  layout
                  layoutDependency={openingStage}
                  transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 0.7, 0.25, 1] }}
                  key={`legend:${player}`}
                  className={`riftbound-corner-legend ${player === viewerId ? "is-local" : "is-rival"}`}
                >
                  {(["legend", "champion"] as const).map((zone) => (
                    <Motion.div
                      key={zone}
                      className={`riftbound-identity-card identity-${zone}`}
                      layout
                      layoutDependency={openingStage}
                      transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 0.7, 0.25, 1] }}
                    >
                      {openEdge && zone === "legend" && (
                        <Crown className="riftbound-legend-mark" aria-hidden size={12} />
                      )}
                      {zone === "legend" &&
                        !openingStage &&
                        (boardInteraction
                          ? boardInteraction.focusOwner
                          : state.manual?.focus?.holderId) === player && (
                          <RiftboundIdentityHalo
                            local={player === viewerId}
                            domains={
                              state.cardDefinitions[
                                orderedZoneCards(state, player, "legend")[0]?.cardId ?? ""
                              ]?.domains ?? []
                            }
                          />
                        )}
                      <RiftboundCardZone
                        state={state}
                        player={player}
                        zone={zone}
                        boardInteraction={boardInteraction}
                        label={
                          {
                            legend: m.legend(),
                            champion: m.champion(),
                            deck: m.main_deck(),
                            discard: m.trash(),
                            banished: m.banished(),
                          }[zone]
                        }
                        local={player === viewerId}
                        disabled={disabled}
                        selected={selected}
                        onSelect={setSelected}
                        onGesture={gesture}
                        onInspect={setInspected}
                        onMove={() => selected && move(selected, { ownerId: player, zone })}
                        onBrowse={() =>
                          setBrowsing({
                            player,
                            zone,
                            label: `${player === viewerId ? m.your() : m.opponent()} ${{ legend: m.legend(), champion: m.champion(), deck: m.main_deck(), discard: m.trash(), banished: m.banished() }[zone]}`,
                          })
                        }
                      />
                    </Motion.div>
                  ))}
                  {state.teams?.[player] && (
                    <span className="riftbound-team-score">
                      {state.teams[player]} · {tableTeamScore(state, player)} {m.points()}
                    </span>
                  )}
                  <RiftboundScore
                    compact={openEdge}
                    domains={
                      state.cardDefinitions[
                        orderedZoneCards(state, player, "legend")[0]?.cardId ?? ""
                      ]?.domains ?? []
                    }
                    ownsTurn={!openingStage && state.turn.actorId === player}
                    score={state.scores?.[player] ?? 0}
                    target={state.targetScore ?? 8}
                    local={player === viewerId}
                    disabled={disabled}
                    onChange={(value) => dispatch({ type: "set_score", value })}
                  />
                </Motion.div>
                <RiftboundHand
                  openEdge={openEdge}
                  key={player}
                  phone={phone}
                  openingSelection={player === viewerId ? openingSelection : undefined}
                  boardInteraction={boardInteraction}
                  dragMotion={motion}
                  state={state}
                  player={player}
                  local={player === viewerId}
                  disabled={disabled}
                  selected={selected}
                  onSelect={setSelected}
                  onGesture={gesture}
                  onInspect={setInspected}
                  onReturn={() => selected && move(selected, { ownerId: player, zone: "hand" })}
                />
              </section>
            ))}
          </div>
          <PileArena.Provider value={arenaNodeRef}>
            {!readOnly && (
              <ManualTabletopTools
                phone={phone}
                state={state}
                viewerId={viewerId}
                selected={selected}
                setSelected={setSelected}
                interactions={manual}
                sidebarActionsHost={sidebarActionsHost}
                closeMatchMenu={closeMatchMenu}
                consentPending={consentPending}
                inspect={setInspected}
                disabled={disabled}
                recover={recover}
              />
            )}
            {manual.peekOpen && !readOnly && (
              <RiftboundDeckPeek
                state={state}
                viewerId={viewerId}
                ui={manual}
                dragging={peekDragging}
                disabled={disabled}
                inspect={setInspected}
              />
            )}
          </PileArena.Provider>
        </PointerDragDropSurface>
        <ManualTabletopOverlays
          state={state}
          layoutVersion={anchors}
          rootRef={arenaNodeRef}
          width={arenaBounds.width}
          height={arenaBounds.height}
        />
        {!readOnly && <RiftboundGestureWheel ui={manual} state={state} />}
        {correction?.enabled && (
          <RiftboundCorrectionPanel state={state} session={correction} viewerId={viewerId} />
        )}
        {boardMenu && (
          <RiftboundBoardContextMenu
            point={boardMenu}
            actions={boardMenuActions}
            close={() => setBoardMenu(null)}
          />
        )}
        {fieldMenu && !disabled && (
          <RiftboundFieldMenu
            field={fieldMenu.field}
            point={fieldMenu}
            state={state}
            viewerId={viewerId}
            ui={manual}
            close={() => setFieldMenu(null)}
          />
        )}
        {readOnly && !boardInteraction && (
          <div className="riftbound-readonly-status" role="status">
            {state.runtimeProfile === "automated-hosted"
              ? m.hosted_automated()
              : state.runtimeProfile === "automated-practice"
                ? m.automated_practice()
                : readOnlyLabel}
          </div>
        )}
        {!boardInteraction &&
          selected &&
          state.cards[selected] &&
          !disabled &&
          !manual.toolsOpen &&
          !manual.peekOpen && (
            <RiftboundCardMenu
              state={state}
              id={selected}
              viewerId={viewerId}
              ui={manual}
              dispatch={dispatch}
              inspect={setInspected}
              close={() => setSelected(null)}
            />
          )}
        <RiftboundCardPreviewContext.Provider
          value={({ id, cardId }) => {
            const card = state.cards[id];
            if (card?.cardId === cardId && canInspectTabletopCard(card, viewerId, state))
              return () => setInspected(id);
          }}
        >
          {openEdge && (
            <div className="riftbound-goal" aria-hidden="true">
              <Trophy size={14} />
              {state.targetScore ?? 8}
            </div>
          )}
          {phone && !openingStage && !state.terminal && state.turn.actorId && (
            <div
              className="riftbound-phone-turn"
              data-local={state.turn.actorId === viewerId || undefined}
            >
              {openEdge && <Sun size={15} aria-hidden="true" />}
              <span>
                {state.turn.actorId === viewerId ? m.your_turn() : m.opponent_s_turn_label()}
              </span>
            </div>
          )}
          <Activity mode={consentPending ? "hidden" : "visible"}>
            <PhoneWidth.Provider value={phone ? arenaBounds.width : 0}>
              <PileArena.Provider value={arenaNodeRef}>{boardControls}</PileArena.Provider>
            </PhoneWidth.Provider>
            {phone && boardInteraction?.damageBoardControls && (
              <RiftboundFieldDamageControls controls={boardInteraction.damageBoardControls} />
            )}
          </Activity>
          {consentPrompt}
        </RiftboundCardPreviewContext.Provider>
        {lost && (
          <div className="riftbound-arena-error">
            <p>{m.the_3d_view_was_interrupted_your_match_is_preserved()}</p>
            <Button
              onClick={() => {
                setLost(false);
                setRetry((v) => v + 1);
              }}
            >
              {m.retry_3d_view()}
            </Button>
          </div>
        )}
        <PileArena.Provider value={arenaNodeRef}>
          <TargetFilterModal
            opened={!!browsing && !canInspect}
            onClose={() => setBrowsing(null)}
            title={browsing?.label ?? m.zone()}
            classNames={{ backdrop: "riftbound-inspection-layer" }}
            filter={{ kind: "entity", includeHidden: true }}
            table={{
              status: { activeSeatId: viewerId, phase: "browse", turn: 0, stateVersion: 0 },
              seats: [],
              zones: [],
            }}
            entities={browsedCards}
            cardInspection={{ kind: "external" }}
            onSelect={chooseBrowsedCard}
            renderCard={
              browsedPile
                ? (entity, visual) => (
                    <button
                      type="button"
                      className="block w-full text-left"
                      data-sim-entity-id={entity.id}
                      aria-label={entity.title}
                      onClick={() => chooseBrowsedCard(entity)}
                    >
                      <RiftboundPileReveal
                        entity={entity}
                        origin={browsedPile}
                        index={browsedCards.findIndex((c) => c.id === entity.id)}
                      >
                        {visual}
                      </RiftboundPileReveal>
                    </button>
                  )
                : undefined
            }
          />
        </PileArena.Provider>
        <RiftboundCardInspection
          onPlayAndHold={
            inspected && boardInteraction?.playAndHold?.available(inspected)
              ? () => {
                  if (boardInteraction.playAndHold?.run(inspected)) setInspected(null);
                }
              : undefined
          }
          hiddenAction={
            inspected && canInspect && inspectedCard?.ownerId === viewerId
              ? boardInteraction?.hiddenInspection?.(inspected)
              : undefined
          }
          card={inspectedCard}
          state={state}
          viewerId={viewerId}
          {...(readOnly ? { readOnly: true } : { disabled, dispatch })}
          onClose={() => setInspected(null)}
          onInspect={setInspected}
        />
      </div>
    </SimulatorEntityVisualProvider>
  );
}

/** Match the board's art/name crop and printed footer in the scrolling row. */
function BaseCardFace({ placement: p }: { placement: Placement }) {
  const crop = boardArtworkCrop(p.entity.imageUrl, p.card.token);
  const footer = boardArtworkFooter(p.entity.imageUrl);
  const regions = p.concealed ? [{ x: 0, y: 0, width: 1, height: 1 }] : [crop, footer];
  const total = regions.reduce((sum, region) => sum + region.height / region.width, 0);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 4 }}>
      {regions.map((region, index) => (
        <div
          key={index}
          aria-hidden={index > 0 || undefined}
          style={{
            position: "relative",
            overflow: "hidden",
            height: `${(region.height / region.width / total) * 100}%`,
          }}
        >
          <div
            style={{
              position: "absolute",
              width: `${100 / region.width}%`,
              height: `${100 / region.height}%`,
              left: `${(-region.x / region.width) * 100}%`,
              top: `${(-region.y / region.height) * 100}%`,
            }}
          >
            <CardFace entity={p.entity} fill as="div" fullImageChrome="edge-to-edge" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ArenaScene({
  textureUrls,
  profile,
  placements,
  actionState,
  zones,
  selected,
  hovered,
  motion,
  dragGroup,
  statusDocks,
  pixelScale,
  reduced,
  retry,
  animationDuration,
  hiddenCards,
  baronArrival,
}: {
  profile: RiftboundBoardProfile;
  placements: Placement[];
  textureUrls: string[];
  actionState?: RiftboundBoardInteraction["actionState"];
  zones: RiftboundArenaZone[];
  selected: ReadonlySet<string>;
  hovered: string | null;
  motion: DragMotion<string>;
  dragGroup?: { source: string; units: ReadonlySet<string> };
  statusDocks: Map<string, HTMLDivElement>;
  pixelScale: number;
  reduced: boolean;
  retry: number;
  animationDuration: number;
  hiddenCards: ReadonlySet<string>;
  baronArrival?: BaronArrival;
}) {
  const textures = useSceneTextures(textureUrls, {
    retryKey: retry,
    loadArtwork: loadRiftboundArtwork,
  });
  const { camera, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    // The board is measured once; its three rows fill the same frustum as the
    // DOM resource rows. Hands sit above this layer and never affect framing.
    const halfHeight = profile.height / 2;
    const halfWidth = profile.width / 2;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.zoom = 1;
    camera.position.set(0, 20, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  }, [profile, camera, invalidate]);
  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight
        position={[-6, 14, 5]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.001}
      />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.3} />
      </mesh>
      {/* One continuous battlefield surface, clipped by the viewport rather than zone edges. */}
      {zones
        .filter((zone) => zone.ownerId === "shared")
        .slice(0, 1)
        .map((zone) => (
          <group key="shared-surface">
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, zone.z]}>
              <planeGeometry args={[80, zone.depth]} />
              <meshBasicMaterial color="#8baca7" transparent opacity={0.035} />
            </mesh>
          </group>
        ))}
      {zones
        .filter((zone) => zone.zone === "base")
        .map((zone) => {
          // Bound the base surface to its units instead of spanning the pile area.
          const baseCards = placements.filter((card) => card.zoneId === zone.id);
          const occupiedWidth = Math.max(
            0,
            ...baseCards.map(
              (card) =>
                2 * Math.abs(card.x - zone.x) +
                (Math.abs(Math.sin(card.turn)) > 0.5 ? card.width / card.aspect : card.width),
            ),
          );
          const surfaceWidth = Math.min(zone.width, Math.max(4.8, occupiedWidth + 0.5));
          return (
            <group key={zone.id}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[zone.x, 0, zone.z]}>
                <planeGeometry args={[surfaceWidth, zone.depth]} />
                <meshBasicMaterial color="#142b30" transparent opacity={0.12} />
              </mesh>
            </group>
          );
        })}
      {placements.map((p) => (
        <ArenaCard
          key={p.id}
          placement={p}
          texture={textures.get(p.url)?.texture}
          failed={textures.get(p.url)?.failed}
          selected={selected.has(p.id)}
          actionable={actionState?.(p.id) === "available"}
          raised={!p.card.attachedTo && hovered === p.id}
          motion={motion}
          dragId={dragGroup?.units.has(p.card.attachedTo ?? p.id) ? dragGroup.source : p.id}
          statusDocks={statusDocks}
          pixelScale={pixelScale}
          reduced={reduced}
          animationDuration={animationDuration}
          hidden={hiddenCards.has(p.id)}
          arrival={baronArrival?.cardId === p.id ? baronArrival : undefined}
          arrivalField={zones.find((zone) => zone.id === p.zoneId)}
        />
      ))}
    </>
  );
}
export function ArenaCard({
  placement: p,
  texture,
  failed,
  selected,
  actionable = false,
  raised,
  motion,
  dragId,
  statusDocks,
  pixelScale = 1,
  reduced,
  animationDuration,
  hidden,
  arrival,
  arrivalField,
}: {
  placement: Placement;
  texture?: import("three").Texture;
  failed?: boolean;
  selected: boolean;
  actionable?: boolean;
  raised: boolean;
  motion: DragMotion<string>;
  dragId?: string;
  statusDocks?: Map<string, HTMLDivElement>;
  pixelScale?: number;
  reduced: boolean;
  animationDuration: number;
  hidden: boolean;
  arrival?: BaronArrival;
  arrivalField?: Pick<RiftboundArenaZone, "x" | "z" | "width" | "depth">;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const artworkCrop =
    !p.concealed && p.entity.face === "public"
      ? p.artTile
        ? phoneArtWindow
        : boardArtworkCrop(p.entity.imageUrl, p.card.token)
      : undefined;
  const fallback = useMemo(
    () =>
      !texture && !p.concealed ? createCardTextTexture(p.entity, p.aspect, invalidate) : undefined,
    [texture, p.entity, p.aspect, p.concealed, invalidate],
  );
  useEffect(() => () => fallback?.dispose(), [fallback]);
  const pose = baronCardPose(
    arrival,
    { x: p.x, y: p.y + (raised ? 0.18 : 0), z: p.z, turn: p.turn, scale: p.width },
    arrivalField,
  );
  const ref = useCardPose(pose, {
    reduced,
    drag: { motion, id: dragId ?? p.id },
    // A viewport resize changes the camera scale immediately. Match it in the
    // same frame; only gameplay moves should tween from the previous card pose.
    resetKey: `${p.concealed}:${pixelScale}`,
    transition: {
      key: `${pose.x}:${pose.z}:${pose.turn}:${pose.scale}`,
      duration: arrival
        ? (arrival.durationMs / 1000) * (arrival.phase === "landing" ? 0.36 : 0.18)
        : animationDuration,
      lift: arrival ? 0.12 : 0.45,
      liftAxis: "y",
      turnDelay: arrival?.phase === "landing" ? 0.18 : 0,
      onStart: () => {
        boardArrival.start();
        reportManualMotion(p.id, "board-pose", "started");
        return () => reportManualMotion(p.id, "board-pose", "released");
      },
      onComplete: () => {
        reportManualMotion(p.id, "board-pose", "settled");
        boardArrival.complete();
      },
    },
  });
  const boardArrival = useBoardArrival(p.id, reduced);
  // A resize can end an in-flight move by snapping it into its new layout.
  useLayoutEffect(() => boardArrival.complete(), [pixelScale]);
  const projected = useMemo(
    () => ({ origin: new Vector3(), right: new Vector3(), down: new Vector3() }),
    [],
  );
  // Use the rendered pose, including drag sway and transfer scale, for DOM icons.
  // Destination anchors alone make badges jump ahead of an animating card.
  useFrame(({ camera, size }) => {
    const dock = statusDocks?.get(p.id);
    const object = ref.current;
    if (!dock || !object) return;
    object.updateWorldMatrix(true, false);
    const pixels = p.width * pixelScale;
    const { origin, right, down } = projected;
    origin.set(0, 0, 0).applyMatrix4(object.matrixWorld).project(camera);
    right
      .set(1 / pixels, 0, 0)
      .applyMatrix4(object.matrixWorld)
      .project(camera);
    down
      .set(0, -1 / pixels, 0)
      .applyMatrix4(object.matrixWorld)
      .project(camera);
    const x = ((origin.x + 1) * size.width) / 2;
    const y = ((1 - origin.y) * size.height) / 2;
    const a = ((right.x - origin.x) * size.width) / 2;
    const b = ((origin.y - right.y) * size.height) / 2;
    const c = ((down.x - origin.x) * size.width) / 2;
    const d = ((origin.y - down.y) * size.height) / 2;
    dock.style.transform = `matrix(${a}, ${b}, ${c}, ${d}, ${x}, ${y})`;
    dock.style.visibility = object.visible ? "visible" : "hidden";
  });
  return (
    <group
      ref={ref}
      visible={!hidden && arrival?.phase !== "opening"}
      name={`riftbound-card:${p.id}`}
    >
      <SceneCard
        texture={texture ?? fallback}
        artworkCrop={
          texture && p.concealed && p.card.hiddenAt
            ? { x: 0, y: 0.1625, width: 1, height: 0.675 }
            : texture
              ? artworkCrop
              : undefined
        }
        artworkFooter={
          artworkCrop && !p.artTile ? boardArtworkFooter(p.entity.imageUrl) : undefined
        }
        aspect={p.aspect}
        failed={failed}
        edgeColor="#a18d66"
        rounded
      />
      {p.card.attachedTo && !p.concealed && p.entity.face === "public" && (
        <SceneGearTitle placement={p} pixelScale={pixelScale} source={texture} />
      )}
      {!p.artTile && p.might !== undefined && !p.concealed && (
        <SceneMightBadge
          key={`${p.might}:${p.mightAdjustment}:${p.mightFrame}`}
          value={p.might}
          adjustment={p.mightAdjustment}
          frameUrl={p.mightFrame}
          aspect={p.aspect}
        />
      )}
      <SceneCardMarkers markers={p.markers} placement={p} />
      {(selected || actionable) && <ArenaCardOutline selected={selected} aspect={p.aspect} />}
    </group>
  );
}

function ArenaCardOutline({ aspect, selected }: { aspect: number; selected: boolean }) {
  const outlines = useMemo(() => {
    const roundedRect = (path: Path, inset: number) => {
      const x = 0.5 - inset;
      const y = 0.5 / aspect - inset;
      const r = 0.07 - inset;
      path.moveTo(-x + r, -y);
      path.lineTo(x - r, -y);
      path.quadraticCurveTo(x, -y, x, -y + r);
      path.lineTo(x, y - r);
      path.quadraticCurveTo(x, y, x - r, y);
      path.lineTo(-x + r, y);
      path.quadraticCurveTo(-x, y, -x, y - r);
      path.lineTo(-x, -y + r);
      path.quadraticCurveTo(-x, -y, -x + r, -y);
    };
    const ring = (outer: number, inner: number) => {
      const shape = new Shape();
      const hole = new Path();
      roundedRect(shape, outer);
      roundedRect(hole, inner);
      shape.holes.push(hole);
      return shape;
    };
    return { separation: ring(-0.014, 0.038), signal: ring(-0.004, selected ? 0.022 : 0.009) };
  }, [aspect, selected]);
  return (
    <group>
      <mesh position={[0, 0, 0.024]}>
        <shapeGeometry args={[outlines.separation]} />
        <meshBasicMaterial color="#071317" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <shapeGeometry args={[outlines.signal]} />
        <meshBasicMaterial color={selected ? "#79ead9" : "#72e2b7"} toneMapped={false} />
      </mesh>
    </group>
  );
}

function UnavailableBoard() {
  // Canvas fallback content mounts even when WebGL is working.
  // Only the actual arena/context-loss state may report contact availability.
  return (
    <div className="riftbound-arena-error">
      {m.webgl_rendering_is_unavailable_in_this_browser()}
    </div>
  );
}

/** Top-down orthographic projection, shared by every DOM visual and hit area.
 * Elevation does not affect x/z in this camera. No asynchronous canvas-size state. */
function arenaAnchors(
  zones: RiftboundArenaZone[],
  placements: Placement[],
  profile: RiftboundBoardProfile,
  scale: number,
): Record<string, Bounds> {
  const bounds = (x: number, z: number, width: number, depth: number, _elevation = 0): Bounds => ({
    left: (x - width / 2 + profile.width / 2) * scale,
    top: (z - depth / 2 + profile.height / 2) * scale,
    width: width * scale,
    height: depth * scale,
  });
  return Object.fromEntries([
    ...zones.map((z) => [z.id, bounds(z.x, z.z, z.width, z.depth)]),
    ...placements.map((p) => {
      const rotated = Math.abs(Math.sin(p.turn)) > 0.5;
      return [
        p.id,
        bounds(
          p.x,
          p.z,
          rotated ? p.width / p.aspect : p.width,
          rotated ? p.width : p.width / p.aspect,
          p.y,
        ),
      ];
    }),
  ]);
}
