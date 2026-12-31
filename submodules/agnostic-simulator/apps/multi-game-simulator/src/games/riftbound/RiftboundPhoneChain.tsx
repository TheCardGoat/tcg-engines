import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PointerDroppable, type PendingResolutionCard } from "@tcg/simulator-ui";
import { m } from "../../i18n/messages";
import { riftboundTextureUrl } from "./card-art";

const size = 5;
type Position = { head: string; page: number };
const PageContext = createContext<[Position, (next: Position) => void] | null>(null);
export function PhoneChainPages({ children }: { children: ReactNode }) {
  const value = useState({ head: "", page: 0 });
  return <PageContext.Provider value={value}>{children}</PageContext.Provider>;
}

// The preview is portaled, while legal drops belong to the arena's drag surface.
// Use the same order, geometry and public faces for both.
export function RiftboundPhoneChain({
  stack = false,
  cards,
  inspect,
  choose,
}: {
  stack?: boolean;
  cards: readonly (PendingResolutionCard & { target?: string })[];
  inspect?: (id: string) => void;
  choose?: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const fallback = useState({ head: "", page: 0 });
  const [position, setPosition] = useContext(PageContext) ?? fallback;
  const head = cards[0]?.anchorId;
  if (!head) return null;
  const page = position.head === head ? position.page : 0;
  if (stack && inspect && cards.length > 1 && !expanded) {
    return (
      <div className="riftbound-phone-chain" data-stack="closed">
        <button
          type="button"
          className="riftbound-stack-toggle"
          aria-label={m.chain() + " · " + cards.length}
          aria-expanded={false}
          onClick={() => setExpanded(true)}
        >
          {cards.slice(0, 3).map(({ entity, anchorId }) => (
            <span key={anchorId} data-sim-anchor-id={anchorId}>
              {entity.face === "public" && entity.imageUrl && (
                <img alt="" src={riftboundTextureUrl(entity.imageUrl)} />
              )}
            </span>
          ))}
          <strong>+{cards.length - 1}</strong>
        </button>
      </div>
    );
  }
  const start = Math.min(page, Math.floor((cards.length - 1) / size)) * size;
  const end = Math.min(cards.length, start + size);
  const step = (direction: 1 | -1) => {
    const count = direction === 1 ? cards.length - end : start;
    const move = () => setPosition({ head, page: start / size + direction });
    const label = direction === 1 ? `+${count} ›` : `‹ ${count}`;
    if (!count) return <span className="riftbound-chain-page" />;
    if (inspect || choose)
      return (
        <button
          type="button"
          className="riftbound-chain-page"
          aria-label={`${m.chain()} ${start + direction * size + 1}–${Math.min(start + (direction + 1) * size, cards.length)}`}
          onClick={move}
        >
          {label}
        </button>
      );
    return (
      <PointerDroppable className="riftbound-chain-page" id={`chain-page:${direction}`}>
        {({ isOver }) => <Dwell active={isOver} move={move} label={label} />}
      </PointerDroppable>
    );
  };
  return (
    <div
      className="riftbound-phone-chain"
      data-stack={stack && cards.length === 1 ? "single" : undefined}
      role="group"
      aria-label={`${m.chain()} · ${cards.length}`}
      data-targeting={!inspect || undefined}
    >
      {stack && expanded && cards.length > 1 && (
        <button
          type="button"
          className="riftbound-stack-close"
          aria-label={m.chain()}
          aria-expanded="true"
          onClick={() => setExpanded(false)}
        >
          ×
        </button>
      )}
      {cards.length > size && step(-1)}
      {cards.slice(start, end).map((card, index) => {
        const number = start + index + 1;
        const { entity, anchorId, target } = card;
        const label = `${number}. ${card.ownerLabel} · ${entity.title} · ${card.label}`;
        const face = (
          <>
            {entity.face === "public" && entity.imageUrl && (
              <img alt="" src={riftboundTextureUrl(entity.imageUrl)} />
            )}
            <b data-stack-link>{number}</b>
          </>
        );
        const attrs = {
          "data-chain-entry": number,
          "data-owner": card.ownerTone,
          "aria-label": label,
        };
        if (inspect)
          return (
            <button
              type="button"
              key={anchorId}
              data-sim-anchor-id={anchorId}
              {...attrs}
              aria-label={m.inspect_title({ title: entity.title })}
              aria-description={label}
              onClick={() => inspect(entity.id)}
            >
              {face}
            </button>
          );
        if (target && choose) {
          const id = target.slice("attach:".length);
          return (
            <button
              type="button"
              key={anchorId}
              {...attrs}
              data-riftbound-card={id}
              onClick={() => choose(id)}
            >
              {face}
            </button>
          );
        }
        return target ? (
          <PointerDroppable key={anchorId} id={target} {...attrs} data-phone-drop={target}>
            {face}
          </PointerDroppable>
        ) : (
          <span key={anchorId} {...attrs} aria-disabled="true">
            {face}
          </span>
        );
      })}
      {cards.length > size &&
        Array.from({ length: size - (end - start) }, (_, i) => (
          <span className="riftbound-chain-spacer" aria-hidden="true" key={i} />
        ))}
      {cards.length > size && step(1)}
    </div>
  );
}

function Dwell({ active, move, label }: { active: boolean; move: () => void; label: string }) {
  // One page per entry. A slow drag must not skip the freshly exposed targets.
  const turned = useRef(false);
  useEffect(() => {
    if (!active) {
      turned.current = false;
      return;
    }
    if (turned.current) return;
    const timer = window.setTimeout(() => {
      turned.current = true;
      move();
    }, 460);
    return () => window.clearTimeout(timer);
  }, [active, move]);
  return <span>{label}</span>;
}
