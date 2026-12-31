import { useDndContext, useDraggable } from "@dnd-kit/core";
import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, useId, useState } from "react";
import { CardFace, CardInspectionLayout } from "@tcg/simulator-ui";
import { cardFaceUrl } from "./card-art";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import type { CardView } from "@tcg/hubworld-aidalon-engine";

export function cardEntity(card: CardView): SimulatorEntity {
  const def = card.definition;
  return {
    id: card.id,
    title: def?.name ?? "Hidden card",
    subtitle: def?.type ?? "",
    ownerId: "",
    kind: def?.type === "seeker" ? "leader" : "card",
    face: def ? "public" : "hidden",
    states: card.exhausted ? ["rested"] : [],
    traits: [],
    imageUrl: cardFaceUrl(def),
    imageAspectRatio: 5 / 7,
    stats: def?.cost === undefined ? [] : [{ label: "Cost", value: String(def.cost) }],
    details: { rules: def?.text ? [{ id: "text", kind: "text", text: def.text }] : [] },
  };
}

export function ActionCost({ label }: { label: string }) {
  return label
    .split(/( shards?\b)/)
    .map((part, index) =>
      part.startsWith(" shard") ? (
        <span
          key={index}
          className="hwa-symbol"
          data-symbol="shard"
          role="img"
          aria-label={part.trim()}
        />
      ) : (
        part
      ),
    );
}

export function CardTile({
  mobile,
  anchor,
  card,
  selected,
  onPick,
  onInspect,
  dragCardId,
  reason,
  actionLabel,
}: {
  mobile?: boolean;
  anchor?: string;
  card: CardView;
  selected?: boolean;
  onPick: (anchor: HTMLElement) => void;
  onInspect?: () => void;
  dragCardId?: string;
  reason?: string;
  actionLabel?: string;
}) {
  const { active } = useDndContext();
  const [preview, setPreview] = useState<"left" | "right" | null>(null);
  const action = active ? undefined : actionLabel;
  const mobileFace = mobile ? cardFaceUrl(card.definition) : undefined;
  const idleId = useId();
  const drag = useDraggable({ id: dragCardId ?? idleId, disabled: !dragCardId });
  return (
    <div
      className="hwa-card-tile"
      data-motion-anchor={anchor}
      data-dragging={drag.isDragging || undefined}
    >
      <button
        type="button"
        className="hwa-hand-hit"
        title={!action ? reason : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && onInspect)
            setPreview(event.clientX > window.innerWidth / 2 ? "left" : "right");
        }}
        onPointerLeave={() => setPreview(null)}
        onPointerDownCapture={() => setPreview(null)}
        onFocus={(event) => {
          if (onInspect && event.currentTarget.matches(":focus-visible"))
            setPreview(
              event.currentTarget.getBoundingClientRect().left > window.innerWidth / 2
                ? "left"
                : "right",
            );
        }}
        onBlur={() => setPreview(null)}
        ref={drag.setNodeRef}
        {...(dragCardId ? drag.attributes : {})}
        {...(dragCardId ? drag.listeners : {})}
        onKeyDown={(event) => {
          if (onInspect && event.shiftKey && event.key === "F10") {
            event.preventDefault();
            onInspect();
            return;
          }
          if (dragCardId && event.key !== "Enter") drag.listeners?.onKeyDown?.(event);
        }}
        onContextMenu={
          onInspect
            ? (event) => {
                event.preventDefault();
                onInspect();
              }
            : undefined
        }
        aria-keyshortcuts={onInspect ? "Shift+F10" : undefined}
        data-playable={!!action || undefined}
        aria-describedby={
          [action && idleId, dragCardId && drag.attributes["aria-describedby"]]
            .filter(Boolean)
            .join(" ") || undefined
        }
        data-draggable={dragCardId ? true : undefined}
        aria-label={card.definition?.name ?? "Hidden card"}
        aria-pressed={selected}
        onClick={(event) => onPick(event.currentTarget)}
      >
        {mobileFace ? (
          <img src={mobileFace} draggable={false} alt="" />
        ) : (
          <CardFace
            as="div"
            density="compact"
            embedded
            entity={cardEntity(card)}
            selected={selected}
          />
        )}
        {action && (
          <span id={idleId} className="hwa-action-label">
            <ActionCost label={action} />
          </span>
        )}
      </button>
      {preview &&
        !active &&
        !action &&
        reason &&
        createPortal(<div className="hwa-reason">{reason}</div>, document.body)}
      {preview && !active && card.definition && (
        <CardPeek src={cardFaceUrl(card.definition)} side={mobile ? "board" : preview} />
      )}
      <span>{card.definition?.name ?? "Hidden card"}</span>
    </div>
  );
}

export function PrintedCard({ card }: { card: CardView }) {
  const def = card.definition;
  if (!def) return <p>Unforged card. Its identity is hidden.</p>;
  const stats = [
    ["Cost", def.cost],
    ["Barrier", def.barrier],
    ["Scrap", def.scrap],
    ["Shard limit", def.shardLimit],
    ["Council limit", def.councilLimit],
    ["Collect shards", def.collectShards],
    ["Collect cards", def.collectCards],
    ["Tokens", card.tokens || undefined],
  ].filter(([, value]) => value !== undefined);
  return (
    <CardInspectionLayout
      artwork={
        <div className="hwa-inspection-face">
          <CardFace
            as="div"
            density="full"
            fill
            embedded
            fullImageChrome="edge-to-edge"
            entity={cardEntity(card)}
          />
        </div>
      }
    >
      <article className="hwa-inspection-ticket">
        <header>
          <div className="hwa-inspection-meta">
            <span>
              {def.unique ? "Unique " : ""}
              {def.type}
              {card.exhausted ? " · Exhausted" : ""}
            </span>
            <span>{def.id}</span>
          </div>
          <h3>{def.name}</h3>
          {def.subtitle && <p className="hwa-inspection-subtitle">{def.subtitle}</p>}
        </header>
        {stats.length > 0 && (
          <dl>
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {def.text && <p className="hwa-inspection-rules">{def.text}</p>}
      </article>
    </CardInspectionLayout>
  );
}

// The mobile grid sits between the tabs and the hand, clear of both side rails.
// Prefer the lowest open rows, but keep the preview readable on a full grid.
function fitPocketPreview(img: HTMLImageElement, touchY?: number) {
  const grids = document.querySelectorAll(".hwa-pocket-grid");
  const first = grids[0]?.getBoundingClientRect();
  const last = grids[grids.length - 1]?.getBoundingClientRect();
  if (!first || !last) {
    if (touchY === undefined) return;
    const above = touchY > innerHeight / 2;
    const space = (above ? touchY : innerHeight - touchY) - 58;
    const width = Math.min(innerWidth * 0.75, (space * 5) / 7, 310);
    Object.assign(img.style, {
      left: (innerWidth - width) / 2 + "px",
      top: (above ? touchY - 42 - width * 1.4 : touchY + 42) + "px",
      width: width + "px",
    });
    return;
  }
  const gap = 10;
  const ratio = 5 / 7;
  const height = Math.min(
    310 / ratio,
    (first.width - gap * 2) / ratio,
    last.bottom - first.top - gap * 2,
  );
  let bottom = last.bottom - gap;
  let available = height;
  const occupied = Array.from(grids)
    .flatMap((grid) => Array.from(grid.querySelectorAll('.hwa-slot[data-filled="true"]')))
    .map((slot) => slot.getBoundingClientRect())
    .sort((a, b) => b.bottom - a.bottom);
  let edge = bottom;
  for (const slot of [...occupied, { top: first.top, bottom: first.top }]) {
    const space = edge - slot.bottom - gap;
    if (space >= height * 0.6) {
      available = Math.min(height, space);
      bottom = edge;
      break;
    }
    edge = Math.min(edge, slot.top - gap);
  }
  // A board card may sit directly under the preview on a crowded grid.
  if (touchY !== undefined && touchY > bottom - available - 32 && touchY < bottom + 32) {
    const above = touchY - first.top - gap - 32;
    const below = last.bottom - gap - touchY - 32;
    available = Math.min(height, Math.max(above, below));
    bottom = above >= below ? touchY - 32 : last.bottom - gap;
  }
  const width = available * ratio;
  Object.assign(img.style, {
    left: first.left + (first.width - width) / 2 + "px",
    top: bottom - available + "px",
    width: width + "px",
  });
}

export function CardPeek({
  src,
  side,
  touchY,
}: {
  src?: string;
  side: "left" | "right" | "board";
  touchY?: number;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const img = ref.current;
    if (!img) return;
    function fit() {
      if (!img) return;
      if (side === "board") return fitPocketPreview(img, touchY);
      const blocks = Array.from(
        document.querySelectorAll(
          ".hwa-slot[data-filled=true],.hwa-slot[data-target],.hwa-move-bar,.hwa-hud,.hwa-hand-hit,.hwa-action-label,.hwa-tools,.hwa-ticket-punch,.hwa-priority-picker,.hwa-railcar",
        ),
      )
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width);
      const max = Math.min(innerWidth * 0.28, innerHeight * 0.4, 310);
      for (let w = max; w >= 115; w -= 14) {
        const h = w * 1.4;
        for (let offset = 10; offset + w < innerWidth; offset += 22) {
          const x = side === "left" ? offset : innerWidth - offset - w;
          for (let y = 10; y + h < innerHeight; y += 20) {
            if (
              blocks.some(
                (b) =>
                  x < b.right + 4 && x + w > b.left - 4 && y < b.bottom + 4 && y + h > b.top - 4,
              )
            )
              continue;
            Object.assign(img.style, {
              left: x + "px",
              top: y + "px",
              width: w + "px",
              visibility: "visible",
            });
            return;
          }
        }
      }
      img.style.visibility = "hidden";
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });
  return createPortal(
    <img
      ref={ref}
      alt=""
      className="hwa-peek"
      data-side={side}
      data-touch={touchY !== undefined || undefined}
      src={src}
    />,
    document.body,
  );
}
