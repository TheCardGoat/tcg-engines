import { MobileGridBadge, MobileZones, PathMarker, type GridTarget } from "./MobileZones";
import { CardPeek } from "./Cards";

import "./board.css";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { ActionCost } from "./Cards";
import { EyeOff, Search } from "lucide-react";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { useOverlayCardId } from "./TableInput";
import {
  cardActionLabel,
  cardPlacements,
  paths,
  rows,
  placementPreview,
  slotName,
  slotTarget,
} from "./card-actions";
import { useThree } from "@react-three/fiber";
import { TabletopCanvas } from "@tcg/simulator-presentation/tabletop";
import {
  CardSelectionRim,
  SceneCard,
  useCardPose,
  useSceneTextures,
} from "@tcg/simulator-presentation/three";
import { useMediaQuery } from "@mantine/hooks";
import { cardFaceUrl, skyrailArtUrl } from "./card-art";
import type { CardView, District, GameView, Move, Seat } from "@tcg/hubworld-aidalon-engine";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { OrthographicCamera, type Texture } from "three";
import {
  backTexture,
  slotX,
  slotY,
  halfWidth,
  cardWidth,
  cardHeight,
  height,
  districtY,
  districtX,
  tint,
} from "./mat";

function SceneCamera({ width }: { width: number }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.zoom = 1;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, width, invalidate]);
  return null;
}

type Piece = {
  key: string;
  seat: Seat;
  x: number;
  y: number;
  scale: number;
  angle?: number;
  image?: string;
  held?: boolean;
  highlighted?: boolean;
};

function TablePiece({
  piece,
  face,
  back,
  reduced,
}: {
  piece: Piece;
  face?: Texture;
  back: Texture;
  reduced: boolean;
}) {
  const { settings } = useSimulatorSettings();
  const x = piece.x;
  const y = height / 2 - piece.y;
  const target = { x, y, z: 2, turn: piece.angle ?? 0, scale: piece.scale };
  const group = useCardPose(target, {
    rotationX: 0,
    origin: { ...target, z: 7, scale: target.scale * 0.88 },
    reduced: reduced || !!piece.held,
    transition: {
      key: [piece.x, piece.y, piece.angle].join(":"),
      duration: cardMotionMs("tap", settings.animationSpeed) / 1000,
      lift: 12,
    },
  });
  return (
    <group ref={group} visible={!piece.held}>
      <SceneCard
        texture={face ?? back}
        edgeColor={piece.seat ? "#ffc45e" : "#583457"}
        rounded
        aspect={cardWidth / cardHeight}
      />
      {piece.highlighted && <CardSelectionRim selected aspect={cardWidth / cardHeight} />}
    </group>
  );
}

function Pieces({
  pieces,
  heldFace,
  reduced,
}: {
  pieces: Piece[];
  heldFace?: string;
  reduced: boolean;
}) {
  const backs = useMemo(() => tint.map(backTexture), []);
  useEffect(() => () => backs.forEach((map) => map.dispose()), [backs]);
  const faces = pieces.flatMap((piece) => (piece.image ? [piece.image] : []));
  if (heldFace) faces.push(heldFace);
  const textures = useSceneTextures(faces);
  return pieces.map((piece) => (
    <TablePiece
      key={piece.key}
      piece={piece}
      reduced={reduced}
      back={backs[piece.seat]}
      face={piece.image ? textures.get(piece.image)?.texture : undefined}
    />
  ));
}

export type BoardPick = { seat: Seat; slot: number } | { seat: Seat; district: District };
interface BoardProps {
  mobile?: {
    opponentHand?: ReactNode;
    overview: boolean;
    viewer: Seat;
    onPlay: (id: string) => void;
  };
  masked?: ReadonlySet<string>;
  reducedMotion: boolean;
  view: GameView;
  viewer: Seat | null;
  selectedId?: string;
  selectedPlacements: ReturnType<typeof cardPlacements>;
  moves?: Move[];
  onPick: (pick: BoardPick, anchor: HTMLElement) => void;
  onInspect?: (card: CardView) => void;
  onSeeker?: (card: CardView, anchor: HTMLElement) => void;
  onZone?: (title: string, cards: CardView[]) => void;
  onInspectNetwork?: (seat: Seat) => void;
}

function GridHit({
  seat,
  slot,
  cardId,
  canMove,
  actionLabel,
  compact,
  preview,
  canReceive,
  target,
  encounter,
  windowSource,
  onAim,
  selected,
  actionable,
  label,
  cardStatus,
  style,
  onInspect,
  onPick,
  children,
}: {
  seat: Seat;
  slot: number;
  cardId?: string;
  canMove: boolean;
  actionLabel?: string;
  compact: boolean;
  preview?: string;
  canReceive: boolean;
  target: boolean;
  encounter: boolean;
  windowSource: boolean;
  onAim?: (active: boolean) => void;
  selected: boolean;
  actionable: boolean;
  label: string;
  cardStatus?: string;
  style: CSSProperties;
  onInspect?: () => void;
  onPick: BoardProps["onPick"];
  children: ReactNode;
}) {
  const idleId = useId();
  const statusId = useId();
  const drag = useDraggable({ id: cardId ?? idleId, disabled: !canMove });
  const drop = useDroppable({ id: slotTarget(seat, slot), disabled: !canReceive });
  const dragRef = drag.setNodeRef;
  const dropRef = drop.setNodeRef;
  const attach = useCallback(
    (element: HTMLButtonElement | null) => {
      dragRef(element);
      dropRef(element);
    },
    [dragRef, dropRef],
  );
  return (
    <button
      type="button"
      className="hwa-slot"
      data-index={slot}
      data-motion-anchor={seat + ":grid:" + slot}
      data-lane={paths[slot % 3]}
      data-row={rows[Math.floor(slot / 3)]}
      style={style}
      ref={attach}
      {...(canMove ? drag.attributes : {})}
      {...(canMove ? drag.listeners : {})}
      onKeyDown={(event) => {
        if (onInspect && event.shiftKey && event.key === "F10") {
          event.preventDefault();
          onInspect();
          return;
        }
        if (canMove && event.key !== "Enter") drag.listeners?.onKeyDown?.(event);
      }}
      onContextMenu={
        onInspect
          ? (event) => {
              event.preventDefault();
              onInspect();
            }
          : undefined
      }
      onPointerEnter={onAim && (() => onAim(true))}
      onPointerLeave={onAim && (() => onAim(false))}
      onFocus={onAim && (() => onAim(true))}
      onBlur={onAim && (() => onAim(false))}
      data-seat={seat}
      data-playable={!!actionLabel || undefined}
      data-filled={!!cardId}
      data-draggable={canMove || undefined}
      data-dragging={drag.isDragging || undefined}
      data-over={(drop.isOver && target) || undefined}
      data-target={target || undefined}
      data-encounter={encounter || undefined}
      aria-current={encounter ? "step" : undefined}
      data-window-source={windowSource || undefined}
      data-selected={selected || undefined}
      disabled={!actionable}
      title={
        compact
          ? (preview ?? actionLabel)
          : preview || actionLabel || (cardStatus ? label + " · " + cardStatus : label)
      }
      aria-label={label}
      aria-description={target ? "Legal target" : undefined}
      aria-describedby={
        [
          cardStatus && statusId,
          (preview || actionLabel) && idleId,
          canMove && drag.attributes["aria-describedby"],
        ]
          .filter(Boolean)
          .join(" ") || undefined
      }
      onClick={(event) => onPick({ seat, slot }, event.currentTarget)}
    >
      {children}
      {cardStatus && (
        <span id={statusId} hidden>
          {cardStatus}
        </span>
      )}
      {!cardId && !target && (
        <span aria-hidden="true" className="hwa-coordinate">
          {rows[Math.floor(slot / 3)]}
          <br />
          {paths[slot % 3]}
        </span>
      )}
      {actionLabel &&
        !preview &&
        (compact ? (
          <span id={idleId} hidden>
            {actionLabel}
          </span>
        ) : (
          <span id={idleId} className="hwa-action-label">
            <ActionCost label={actionLabel} />
          </span>
        ))}
      {preview && (
        <span id={idleId} hidden>
          {preview}
        </span>
      )}
    </button>
  );
}

// Slot IDs are always front-to-back. Only the displayed row order changes.
const homeSlots = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const awaySlots = [6, 7, 8, 3, 4, 5, 0, 1, 2];
const noMoves: Move[] = [];
export function HubworldBoard({
  mobile,
  masked,
  reducedMotion,
  view,
  viewer,
  selectedId,
  selectedPlacements,
  moves = noMoves,
  onSeeker,
  onZone,
  onInspectNetwork,
  onInspect,
  onPick,
}: BoardProps) {
  const { active } = useDndContext();
  const overlayId = useOverlayCardId();
  const heldFace =
    viewer !== null && overlayId
      ? cardFaceUrl(view.players[viewer].council.find((card) => card.id === overlayId)?.definition)
      : undefined;
  const destinations = active ? cardPlacements(moves, active.id) : selectedPlacements;
  const narrow = useMediaQuery("(max-width: 700px)") || !!mobile;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [boardFocus, setBoardFocus] = useState<Seat | null>(null);
  const [delveFocus, setDelveFocus] = useState<Seat | null>(null);
  const setFocus = view.delve ? setDelveFocus : setBoardFocus;
  const [fallback, setFallback] = useState(false);
  // A placement always belongs to the acting player. Bring its destinations into view on touch.
  const placing = destinations.length > 0 || !!active;
  const [peek, setPeek] = useState<string | null>(null);
  const defendingSeat = view.delve ? (view.delve.attacker === 0 ? 1 : 0) : null;
  const effectSlots = moves.filter((move) => move.kind === "effect" && move.slot !== undefined);
  const targetMoves = mobile
    ? moves.filter(
        (m) => m.kind === "effect" && (m.targetSeat !== undefined || m.slot !== undefined),
      )
    : effectSlots;
  const targetSeats = new Set(targetMoves.map((move) => move.targetSeat ?? viewer));
  const onlyTargetSeat = targetSeats.size === 1 ? (targetMoves[0]?.targetSeat ?? viewer) : null;
  // Let players inspect the other grid until the next step. A required
  // placement or target takes priority until that choice is complete.
  useLayoutEffect(() => {
    if (!narrow) return;
    const required = placing ? viewer : onlyTargetSeat;
    if (defendingSeat !== null) setDelveFocus(required ?? defendingSeat);
    else {
      setDelveFocus(null);
      if (required !== null) setBoardFocus(required);
    }
  }, [
    narrow,
    placing,
    viewer,
    onlyTargetSeat,
    defendingSeat,
    view.delve?.district,
    view.delve?.row,
  ]);
  const seatInFocus =
    (placing && (!mobile || active) ? viewer : null) ??
    (defendingSeat !== null ? (delveFocus ?? defendingSeat) : boardFocus) ??
    viewer ??
    view.actor;
  const home = mobile?.viewer ?? viewer ?? 0;
  const away = home === 0 ? 1 : 0;
  const seats: Seat[] = mobile?.overview ? [away, home] : narrow ? [seatInFocus] : [0, 1];
  const mobileBoards: ReactNode[] = [];
  const width = halfWidth * seats.length;
  const pieces: Piece[] = [];
  const mats: ReactNode[] = [];
  const anchors: ReactNode[] = [];
  const source = view.windowContext?.target;
  const [aim, setAim] = useState<{ seat: Seat; slot: number } | null>(null);
  // A new decision can reuse a focused slot without a pointer-leave or blur event.
  useLayoutEffect(() => setAim(null), [moves, viewer]);
  const aimMove =
    effectSlots.length === 1
      ? effectSlots[0]
      : effectSlots.find(
          (move) => aim && move.slot === aim.slot && (move.targetSeat ?? viewer) === aim.seat,
        );
  const targetSeat = aimMove?.targetSeat ?? viewer;
  if (
    !mobile &&
    view.windowContext?.abilitySource &&
    source?.slot !== undefined &&
    aimMove?.slot !== undefined &&
    targetSeat !== null &&
    seats.includes(source.seat) &&
    seats.includes(targetSeat) &&
    (source.seat !== targetSeat || source.slot !== aimMove.slot)
  ) {
    const from = seats.indexOf(source.seat) * halfWidth + slotX(source.slot % 3);
    const to = seats.indexOf(targetSeat) * halfWidth + slotX(aimMove.slot % 3);
    anchors.push(
      <svg
        key="effect-link"
        className="hwa-effect-link"
        preserveAspectRatio="none"
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden
      >
        <line x1={from} y1={slotY(source.slot)} x2={to} y2={slotY(aimMove.slot)} />
        <circle cx={to} cy={slotY(aimMove.slot)} r={5} />
      </svg>,
    );
  }
  function place(x: number, y: number, w: number, h: number): CSSProperties {
    return {
      left: `${((x - w / 2) / width) * 100}%`,
      top: `${((y - h / 2) / height) * 100}%`,
      width: `${(w / width) * 100}%`,
      height: `${(h / height) * 100}%`,
    };
  }
  const desktopSeats = mobile ? [] : seats;
  for (const [i, seat] of desktopSeats.entries()) {
    const player = view.players[seat];
    const start = i * halfWidth;
    const delve = seat === defendingSeat ? view.delve : null;
    if (delve) {
      // Offset the car at an occupied stop so the encounter card remains visible.
      const lane = paths.indexOf(delve.district);
      const railX = start + slotX(lane);
      const frontY = slotY(0);
      const arrivalY = lane === 1 ? districtY : slotY(6) - cardHeight * 0.34;
      const arrivalX = start + districtX(lane);
      const currentY = delve.row < 3 ? slotY(delve.row * 3) : arrivalY;
      const occupied = delve.row < 3 && !!player.grid[delve.row * 3 + lane];
      anchors.push(
        <img
          key={seat + "-railcar"}
          className="hwa-railcar"
          src={skyrailArtUrl("railcar")}
          alt=""
          draggable={false}
          style={place(
            delve.row === 3 ? arrivalX : railX + (occupied ? cardWidth * 0.35 : 0),
            currentY,
            delve.row === 3 ? 43 : 88,
            delve.row === 3 ? 25 : 59,
          )}
        />,
        <svg
          key={seat + "-route"}
          className="hwa-delve-route"
          preserveAspectRatio="none"
          viewBox={`0 0 ${width} ${height}`}
          aria-label={`Delve into ${delve.district}, ${rows[delve.row] ?? "District"}`}
          role="img"
        >
          <path
            className="hwa-route-ahead"
            d={`M ${railX} ${frontY} V ${arrivalY} H ${arrivalX}`}
          />
          <path
            className="hwa-route-done"
            d={`M ${railX} ${frontY} V ${currentY} H ${delve.row === 3 ? arrivalX : railX}`}
          />
          {[frontY, slotY(3), slotY(6), arrivalY].map((y, index) => (
            <circle
              key={rows[index] ?? "district"}
              cx={index === 3 ? arrivalX : railX}
              cy={y}
              r={index === delve.row ? 5 : 2.5}
              data-current={index === delve.row || undefined}
            />
          ))}
        </svg>,
      );
    }
    mats.push(
      <div
        key={seat + "-mat"}
        className="hwa-playmat"
        style={place(start + halfWidth / 2, height / 2, halfWidth - 8, height)}
      />,
    );
    const seekerAction = !placing && seat === viewer && cardActionLabel(player.seeker, moves);
    anchors.push(
      <button
        key={seat + "-seeker"}
        data-playable={!!seekerAction || undefined}
        aria-description={seekerAction || undefined}
        className="hwa-mat-zone"
        style={place(start + districtX(2), slotY(0), cardWidth, cardHeight)}
        onClick={(event) =>
          seekerAction && onSeeker
            ? onSeeker(player.seeker, event.currentTarget)
            : onInspect?.(player.seeker)
        }
        title={player.seeker.definition?.name}
      >
        <img src={cardFaceUrl(player.seeker.definition)} alt="" />
        <span>Seeker</span>
        {seekerAction && <b className="hwa-action-label">{seekerAction}</b>}
      </button>,
      <div
        key={seat + "-tokens"}
        className="hwa-mat-tokens"
        style={place(start + districtX(2), slotY(3) + 5, cardWidth, cardHeight - 10)}
      >
        {(["action", "shard", "heat"] as const).map((symbol) => (
          <span key={symbol} title={symbol}>
            <span className="hwa-symbol" data-symbol={symbol} aria-hidden />
            {player[symbol === "action" ? "actions" : symbol === "shard" ? "shards" : "heat"]}
          </span>
        ))}
      </div>,
    );
    for (const zone of ["score", "scrap"] as const) {
      const cards = player[zone];
      const score = zone === "score";
      anchors.push(
        <button
          key={seat + zone}
          className="hwa-mat-zone"
          data-zone={zone}
          data-motion-anchor={seat + ":" + zone}
          style={place(start + districtX(0), slotY(score ? 0 : 3), cardWidth, cardHeight)}
          onClick={() => onZone?.(`Player ${seat + 1} ${zone}`, cards)}
        >
          <strong>
            {cards.length}
            {score && "/3"}
          </strong>
          <span>{zone}</span>
        </button>,
      );
    }
    for (const [col, district] of paths.entries()) {
      if (district === "council") continue;
      const command = placing
        ? undefined
        : moves.find(
            (m) =>
              (m.kind === "delve" && m.district === district && seat !== viewer) ||
              (m.kind === "draw" && seat === viewer && district === "network"),
          );
      const inspect =
        district === "network" && viewer !== null && onInspectNetwork
          ? () => onInspectNetwork(seat)
          : undefined;
      const count = district === "network" ? player.networkCount : player[district].length;
      const x = start + districtX(col);
      anchors.push(
        <button
          key={`${seat}-${district}`}
          className="hwa-district"
          style={place(x, slotY(6), cardWidth, cardHeight)}
          data-district={district}
          data-motion-anchor={seat + ":" + district}
          data-seat={seat}
          data-command={command?.kind}
          data-delve={delve?.district === district || undefined}
          data-window-source={
            (source?.seat === seat && source.district === district && source.slot === undefined) ||
            undefined
          }
          onClick={(event) => onPick({ seat, district }, event.currentTarget)}
          onContextMenu={
            inspect
              ? (event) => {
                  event.preventDefault();
                  inspect();
                }
              : undefined
          }
          onKeyDown={
            inspect
              ? (event) => {
                  if (event.shiftKey && event.key === "F10") {
                    event.preventDefault();
                    inspect();
                  }
                }
              : undefined
          }
          disabled={viewer === null || placing}
          aria-label={`Player ${seat + 1} ${district}, ${count} cards`}
          aria-description={command?.label}
        >
          <span className="hwa-landmark">
            <span className="hwa-landmark-nameplate">
              <span className="hwa-landmark-name">{district}</span>
              <span className="hwa-landmark-count">{count}</span>
            </span>
            {command && (
              <span className="hwa-station-signal">
                {command.kind === "draw" ? "Draw" : "Delve"}
              </span>
            )}
          </span>
        </button>,
      );
      if (inspect) {
        anchors.push(
          <button
            type="button"
            className="hwa-slot-inspect"
            key={seat + "-inspect-network"}
            aria-label={`Inspect Player ${seat + 1} Network`}
            title="Inspect Network"
            style={place(x + 30, slotY(6) - 46, 16, 16)}
            onClick={inspect}
          >
            <Search aria-hidden size={12} />
          </button>,
        );
      }
    }
  }
  for (const [i, seat] of seats.entries()) {
    const player = view.players[seat];
    const start = i * halfWidth;
    const delve = seat === defendingSeat ? view.delve : null;
    const cells: ReactNode[] = [];
    for (const [slot, card] of player.grid.entries()) {
      const x = start + slotX(slot),
        y = slotY(slot);
      const encounter = delve?.row === Math.floor(slot / 3) && delve.district === paths[slot % 3];
      const discovered = encounter ? view.engaged : null;
      const visible = card && (card.forged || viewer === seat);
      const face = visible ? card.definition : discovered?.definition;
      const selected = !!card && selectedId === card.id;
      const placement = seat === viewer ? destinations.find((m) => m.slot === slot) : undefined;
      const effectTarget = moves.some(
        (m) => m.kind === "effect" && m.slot === slot && (m.targetSeat ?? viewer) === seat,
      );
      const target = !!placement || (!placing && effectTarget);
      const name = card
        ? visible
          ? (card.definition?.name ?? "Unforged card")
          : "Unforged card"
        : "Empty";
      const inspect =
        card?.definition && visible && (viewer !== null || view.winner !== null) && onInspect
          ? () => onInspect(card)
          : undefined;
      if (!mobile && card)
        pieces.push({
          key: card.id,
          held: card.id === overlayId || masked?.has(seat + ":grid:" + slot),
          seat,
          x,
          y,
          scale: cardWidth * (card.exhausted ? cardWidth / cardHeight : 1) * 0.97,

          angle: card.exhausted ? -Math.PI / 2 : 0,
          image: cardFaceUrl(face),
          highlighted: selected,
        });
      const cardMoves = card && !placing ? moves.filter((move) => move.cardId === card.id) : [];
      const targetLabel: GridTarget | undefined = placement
        ? placement.kind === "shift"
          ? card
            ? "Swap"
            : "Move"
          : card
            ? "Replace"
            : "Place"
        : target
          ? "Choose"
          : undefined;
      const actionLabel = card && cardMoves.length ? cardActionLabel(card, cardMoves) : undefined;
      (mobile ? cells : anchors).push(
        <GridHit
          key={`${seat}-slot-${slot}`}
          seat={seat}
          slot={slot}
          cardId={card?.id}
          compact={!!mobile}
          actionLabel={actionLabel}
          preview={
            placement
              ? placementPreview(placement.kind, slot, card)
              : mobile && target
                ? targetLabel
                : undefined
          }
          canMove={seat === viewer && !!card && cardPlacements(moves, card.id).length > 0}
          canReceive={seat === viewer}
          target={target}
          encounter={encounter}
          onAim={effectTarget ? (active) => setAim(active ? { seat, slot } : null) : undefined}
          windowSource={source?.seat === seat && source.slot === slot}
          selected={selected}
          actionable={viewer === null || view.winner !== null ? !!inspect : !!card || target}
          style={mobile ? {} : place(x, y, cardWidth, cardHeight)}
          onPick={(viewer === null || view.winner !== null) && inspect ? inspect : onPick}
          onInspect={inspect}
          label={`Player ${seat + 1}, ${slotName(slot)}, ${name}`}
          cardStatus={[
            visible && !card.forged && "Unforged",
            card?.exhausted && "Exhausted",
            card &&
              viewer === seat &&
              !cardActionLabel(card, moves) &&
              !target &&
              (view.actor !== seat
                ? "Wait for your response window"
                : !card.forged
                  ? view.phase !== "instant"
                    ? "Forge during an instant window"
                    : player.shards < (card.definition?.cost ?? 0)
                      ? "Forge needs " + card.definition?.cost + " shards · Have " + player.shards
                      : "No eligible Forge window"
                  : card.exhausted
                    ? "Abilities requiring exhaustion are unavailable"
                    : "No eligible action in this window"),
          ]
            .filter(Boolean)
            .join(", ")}
        >
          {mobile &&
            card &&
            card.id !== overlayId &&
            !masked?.has(seat + ":grid:" + slot) &&
            (face?.image ? (
              <img
                alt=""
                draggable={false}
                className="hwa-pocket-face"
                data-tapped={card.exhausted || undefined}
                src={cardFaceUrl(face)}
              />
            ) : (
              <span className="hwa-pocket-back" data-tapped={card.exhausted || undefined} />
            ))}
          {mobile && card && visible && !card.forged && (
            <span className="hwa-pocket-unforged" title="Unforged" aria-hidden="true">
              <EyeOff size={11} />
            </span>
          )}
          {!mobile && card && (
            <span className="hwa-slot-label">
              {name}
              {visible && !card.forged ? " · Unforged" : ""}
              {card.exhausted ? " · Exhausted" : ""}
            </span>
          )}
          {!!card && card.tokens > 0 && (
            <span className="hwa-cache" aria-label={`${card.tokens} cached shards`}>
              <span className="hwa-symbol" data-symbol="shard" aria-hidden />
              {card.tokens}
            </span>
          )}
          {mobile ? (
            <MobileGridBadge
              target={targetLabel}
              shiftBy={
                placement?.kind === "shift" && placement.from !== undefined
                  ? slot - placement.from
                  : undefined
              }
              card={card}
              moves={cardMoves}
            />
          ) : (
            targetLabel && (
              <span className="hwa-target-plus" aria-hidden>
                {placement && <small>{slotName(slot)}</small>}
                {targetLabel}
                {card && placement && <small>{name}</small>}
              </span>
            )
          )}
        </GridHit>,
      );
      if (!mobile && inspect) {
        anchors.push(
          <button
            type="button"
            className="hwa-slot-inspect"
            key={seat + "-inspect-" + slot}
            aria-label={"Inspect " + name}
            title={"Inspect " + name}
            style={place(x + cardWidth / 2 - 7, y - cardHeight / 2 + 7, 18, 18)}
            onClick={inspect}
          >
            <Search aria-hidden size={12} />
          </button>,
        );
        if (
          peek === seat + "-" + slot &&
          !narrow &&
          !active &&
          !placing &&
          card?.definition?.image
        ) {
          anchors.push(
            <CardPeek
              key={seat + "-preview-" + slot}
              side={seat === 0 ? "right" : "left"}
              src={cardFaceUrl(card.definition)}
            />,
          );
        }
      }
    }
    if (mobile) {
      const direction = seat === away ? "up" : "down";
      mobileBoards.push(
        <section
          key={seat}
          className="hwa-pocket-mat"
          data-toward={direction}
          data-visible-seat={seat}
          aria-label={seat === home ? "Your board" : "Opponent’s board"}
        >
          <MobileZones
            blocked={placing}
            seat={seat}
            viewer={home}
            view={view}
            moves={placing ? noMoves : moves}
            onPlay={mobile.onPlay}
            onSeeker={onSeeker}
            onPick={onPick}
            onZone={onZone}
            onInspectNetwork={onInspectNetwork}
            onInspect={onInspect}
          />
          <div className="hwa-pocket-grid">
            {(seat === away ? awaySlots : homeSlots).map((slot) => (
              <div
                key={slot}
                className="hwa-path-step"
                data-delve-path={delve?.district === paths[slot % 3] || undefined}
                data-breach={
                  (delve?.row === 3 && slot >= 6 && delve.district === paths[slot % 3]) || undefined
                }
              >
                {cells[slot]}
                <PathMarker direction={slot < 3 ? "entry" : direction} />
                {slot >= 6 && (
                  <PathMarker direction={slot === 6 ? "left" : slot === 8 ? "right" : direction} />
                )}
              </div>
            ))}
          </div>
        </section>,
      );
    }
  }
  return (
    <section
      onTouchStart={
        mobile && !mobile.overview
          ? (event) => {
              const touch = event.touches[0];
              swipe.current =
                event.touches.length === 1 &&
                !(event.target instanceof Element && event.target.closest("[data-draggable]"))
                  ? { x: touch.clientX, y: touch.clientY }
                  : null;
            }
          : undefined
      }
      onTouchEnd={
        mobile && !mobile.overview
          ? (event) => {
              const start = swipe.current;
              swipe.current = null;
              const touch = event.changedTouches[0];
              if (!start || !touch || active) return;
              const dx = touch.clientX - start.x;
              if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(touch.clientY - start.y))
                setFocus(dx < 0 ? away : home);
            }
          : undefined
      }
      onPointerOver={(e) => {
        if (e.pointerType !== "mouse") return;
        const el = e.target instanceof Element ? e.target.closest<HTMLElement>(".hwa-slot") : null;
        setPeek(el ? el.dataset.seat + "-" + el.dataset.index : null);
      }}
      onPointerLeave={() => setPeek(null)}
      onPointerDownCapture={() => setPeek(null)}
      className={mobile ? "hwa-pocket-board" : "hwa-board"}
      style={mobile ? undefined : { width: `min(100%, ${(100 * width) / height}cqh)` }}
      aria-label="District grids"
    >
      {(mobile ? !mobile.overview : narrow) && (
        <div className={mobile ? "hwa-pocket-tabs" : "hwa-grid-tabs"} aria-label="Grid to display">
          {(mobile ? ([home, away] as const) : ([0, 1] as const)).map((seat) => (
            <button
              key={seat}
              type="button"
              aria-pressed={seatInFocus === seat}
              data-motion-anchor={seat + ":tab"}
              data-motion-fallback={[
                "network",
                "archives",
                ...Array.from({ length: 9 }, (_, i) => "grid:" + i),
              ]
                .map((zone) => seat + ":" + zone)
                .join(" ")}
              data-window-source={source?.seat === seat || undefined}
              data-has-target={targetSeats.has(seat) || undefined}
              onClick={() => setFocus(seat)}
            >
              {mobile
                ? seat === home
                  ? "Your grid"
                  : "Opponent’s grid"
                : `Player ${seat + 1} grid`}
              {targetSeats.has(seat) && " · Target"}
              {seat === defendingSeat && view.delve && (
                <span className="hwa-delve-tab">
                  {mobile
                    ? `${rows[view.delve.row] ?? "Breach"} · ${view.delve.district}`
                    : " · Delve"}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {mobile?.opponentHand}
      {mobile ? (
        mobileBoards
      ) : (
        <div
          className="hwa-mat"
          data-visible-seat={narrow ? seatInFocus : undefined}
          data-fallback={fallback || undefined}
          style={{ aspectRatio: `${width} / ${height}` }}
        >
          {!fallback && (
            <TabletopCanvas
              orthographic
              camera={{ manual: true, position: [0, 0, 300], near: 0.1, far: 700 }}
              resize={{ offsetSize: true }}
              gl={{ antialias: true, alpha: true }}
              onUnavailable={() => setFallback(true)}
            >
              <ambientLight intensity={2} />
              <directionalLight position={[-150, 100, 240]} intensity={3} />
              <SceneCamera width={width} />
              <group position={[-width / 2, 0, 0]}>
                <Pieces
                  key={String(viewer) + ":" + seats.join("-")}
                  pieces={pieces}
                  heldFace={heldFace}
                  reduced={reducedMotion}
                />
              </group>
            </TabletopCanvas>
          )}
          <section aria-hidden="true">{mats}</section>
          <div className="hwa-board-hits">{anchors}</div>
        </div>
      )}
      {!mobile && fallback && (
        <small className="hwa-gpu-note">
          Graphics unavailable. Use the labeled table controls.
        </small>
      )}
    </section>
  );
}
