import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Cog,
  Ellipsis,
  Hammer,
  HandCoins,
  Layers,
  Move as MoveIcon,
  Plus,
  Replace,
  Search,
  TrainFront,
  Trophy,
  Zap,
} from "lucide-react";
import type { CardView, GameView, Move, Seat } from "@tcg/hubworld-aidalon-engine";
import type { BoardPick } from "./HubworldBoard";
import { cardFaceUrl } from "./card-art";
import { cardActionLabel } from "./card-actions";

const targetIcons = { Choose: Check, Place: Plus, Move: ArrowRight, Swap: ArrowLeftRight, Replace };
export type GridTarget = keyof typeof targetIcons;

function actionBadge(card: CardView, moves: Move[]) {
  const move = moves[0];
  // A shift can have several destinations but is still one action.
  if (moves.length > 1 && !moves.every((m) => m.kind === "shift")) return { icon: Ellipsis };
  switch (move.kind) {
    case "forge":
      return { icon: Hammer, amount: card.definition?.cost ?? 0 };
    case "rush":
      return { icon: Zap, amount: card.definition?.rush ?? 0 };
    case "shift":
      return { icon: MoveIcon };
    case "collect":
      return { icon: HandCoins };
    case "archive":
      return { icon: Archive };
    case "effect":
      return { icon: Check };
    case "stage":
      return { icon: Plus };
    case "ability":
      if (card.definition?.cache && move.label.includes("Cache"))
        return { icon: Layers, amount: card.definition.cache };
      return {
        icon: Zap,
        amount: card.definition?.type === "moment" ? card.definition.cost : undefined,
      };
    default:
      return { icon: Ellipsis };
  }
}

export function MobileGridBadge({
  target,
  shiftBy,
  card,
  moves,
}: {
  target?: GridTarget;
  shiftBy?: number;
  card: CardView | null;
  moves: Move[];
}) {
  const badge = target
    ? { icon: targetIcons[target] }
    : card && moves.length
      ? actionBadge(card, moves)
      : null;
  if (!badge) return null;
  const { icon: Icon, amount } = badge;
  // A shift is one column or one row in the acting player's grid.
  const rotation = shiftBy === -1 ? 180 : shiftBy === -3 ? -90 : shiftBy === 3 ? 90 : 0;
  return (
    <span className="hwa-pocket-badge" data-badge={target ?? moves[0].kind} aria-hidden="true">
      <Icon
        size={amount === undefined ? 13 : 10}
        strokeWidth={2.5}
        style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
      />
      {amount !== undefined && (
        <>
          {amount}
          <i className="hwa-symbol" data-symbol="shard" />
        </>
      )}
    </span>
  );
}

interface MobileZonesProps {
  blocked: boolean;
  seat: Seat;
  view: GameView;
  viewer: Seat;
  moves: Move[];
  onPick: (pick: BoardPick, element: HTMLElement) => void;
  onPlay: (id: string) => void;
  onZone?: (title: string, cards: CardView[]) => void;
  onInspectNetwork?: (seat: Seat) => void;
  onSeeker?: (card: CardView, element: HTMLElement) => void;
  onInspect?: (card: CardView) => void;
}

// The playmat marks each approach and breach with an instant window.
// Keep the instant symbol upright when the path changes direction.
const arrowRotation = { up: 180, down: 0, left: 90, right: -90 };
export function PathMarker({ direction }: { direction: "entry" | keyof typeof arrowRotation }) {
  return (
    <svg
      aria-hidden="true"
      className="hwa-path-marker"
      data-direction={direction}
      viewBox="-24 -8 48 16"
    >
      {direction !== "entry" && (
        <path
          fill="currentColor"
          d="M-21 -2h8l-4 5z M13 -2h8l-4 5z"
          transform={`rotate(${arrowRotation[direction]})`}
        />
      )}
      <circle r="7" fill="currentColor" stroke="#190d20" />
      <path fill="#291124" d="M-4 -4 3.5 -1.5 1.5 1 4 4 -3.5 1.5 -1.5 -1Z" />
    </svg>
  );
}

export function MobileZones({
  blocked,
  seat,
  view,
  viewer,
  moves,
  onPick,
  onPlay,
  onZone,
  onInspectNetwork,
  onSeeker,
  onInspect,
}: MobileZonesProps) {
  const p = view.players[seat];
  const own = viewer === seat;
  const gain = own ? moves.find((m) => m.kind === "gain") : undefined;
  const target = moves.find(
    (m) => m.kind === "effect" && m.targetSeat === seat && m.slot === undefined && !m.district,
  );
  const seeker = p.seeker;
  const action = target?.label ?? (own ? cardActionLabel(seeker, moves) : undefined);
  function district(name: "network" | "archives") {
    const network = name === "network";
    const Icon = network ? TrainFront : Archive;
    const count = network ? p.networkCount : p.archives.length;
    const move = moves.find(
      (m) =>
        (own && network && m.kind === "draw") ||
        (!own && m.kind === "delve" && m.district === name) ||
        (m.kind === "effect" &&
          m.district === name &&
          m.slot === undefined &&
          (m.targetSeat ?? 1 - viewer) === seat),
    );
    const source = view.windowContext?.target;
    return (
      <div className="hwa-pocket-pile">
        <button
          data-motion-anchor={seat + ":" + name}
          data-command={move?.kind}
          data-window-source={
            (source?.seat === seat && source.district === name && source.slot === undefined) ||
            undefined
          }
          data-delve={(view.delve?.district === name && view.delve.attacker !== seat) || undefined}
          aria-current={
            view.delve?.district === name && view.delve.attacker !== seat && view.delve.row === 3
              ? "step"
              : undefined
          }
          aria-label={`Player ${seat + 1} ${name}, ${count} cards`}
          aria-description={move?.label}
          disabled={!!blocked}
          onClick={(e) => onPick({ seat, district: name }, e.currentTarget)}
        >
          {name}
          <strong>
            {network && move && onInspectNetwork && <TrainFront aria-hidden size={11} />}
            {count}
          </strong>
          {move ? (
            <b>{move.kind === "draw" ? "Draw" : move.kind === "delve" ? "Delve" : "Choose"}</b>
          ) : (
            <Icon aria-hidden />
          )}
        </button>
        {network && move && onInspectNetwork && (
          <button
            className="hwa-pocket-search"
            aria-label={`Inspect Player ${seat + 1} Network`}
            onClick={() => onInspectNetwork(seat)}
          >
            <Search size={15} />
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <div className="hwa-pocket-side">
        {(["score", "scrap"] as const).map((zone) => {
          const Icon = zone === "score" ? Trophy : Cog;
          return (
            <button
              key={zone}
              data-motion-anchor={seat + ":" + zone}
              onClick={() => onZone?.(`Player ${seat + 1} ${zone}`, p[zone])}
            >
              {zone}
              <strong>
                {p[zone].length}
                {zone === "score" && "/3"}
              </strong>
              <Icon aria-hidden />
            </button>
          );
        })}
        {district("archives")}
      </div>
      <div className="hwa-pocket-side">
        <button
          className="hwa-pocket-seeker"
          data-motion-anchor={seat + ":seeker"}
          data-command={action || undefined}
          data-tapped={seeker.exhausted || undefined}
          aria-label={seeker.definition?.name + " Seeker"}
          aria-description={action}
          onClick={(e) =>
            target
              ? onPlay(target.id)
              : action
                ? onSeeker?.(seeker, e.currentTarget)
                : onInspect?.(seeker)
          }
        >
          {target ? "Choose" : "Seeker"}
          <img src={cardFaceUrl(seeker.definition)} alt="" />
        </button>
        <button
          className="hwa-pocket-tokens"
          data-command={gain ? "gain" : undefined}
          aria-label={gain?.label}
          disabled={!gain}
          onClick={() => gain && onPlay(gain.id)}
        >
          {(["actions", "shards", "heat"] as const).map((key, i) => (
            <span key={key} data-motion-anchor={seat + ":" + key} aria-label={key + ": " + p[key]}>
              <i className="hwa-symbol" data-symbol={["action", "shard", "heat"][i]} />
              {p[key]}
            </span>
          ))}
          {gain && <b>Gain 1</b>}
        </button>
        {district("network")}
      </div>
    </>
  );
}
