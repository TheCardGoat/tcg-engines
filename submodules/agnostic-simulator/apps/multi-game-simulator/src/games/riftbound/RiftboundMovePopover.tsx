import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpen, MapPin, X } from "lucide-react";
import type { Action, GameState, PlayerId } from "@tcg/riftbound-engine";
import { RiftboundCardPreviewContext } from "./RiftboundCardInspection";

type Move = Extract<Action, { type: "move" }>;

export function RiftboundMovePopover({
  state,
  source,
  actions,
  viewerId,
  disabled,
  onChoose,
  onClose,
}: {
  state: GameState;
  source: { id: string; cardId: string };
  actions: Move[];
  viewerId: PlayerId;
  disabled: boolean;
  onChoose: (move: Move) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    tip: number;
    above: boolean;
  }>();
  const inspect = useContext(RiftboundCardPreviewContext)(source);
  const title = matchCardName(source.cardId);

  useLayoutEffect(() => {
    const el = panel.current;
    const board = el?.closest(".riftbound-tabletop");
    if (!el || !board) return;
    const selector = `[data-riftbound-card="${CSS.escape(source.id)}"]`;
    const resize = new ResizeObserver(place);
    resize.observe(board);
    resize.observe(el);

    function place() {
      if (!el || !board) return;
      const card = [...board.querySelectorAll<HTMLElement>(selector)].find(
        (candidate) => candidate.getBoundingClientRect().width > 0,
      );
      if (origin.current !== card) {
        if (origin.current) resize.unobserve(origin.current);
        if (card) resize.observe(card);
        origin.current = card ?? null;
      }
      const bounds = board.getBoundingClientRect();
      const rect = card?.getBoundingClientRect();
      if (!rect || !rect.height || !bounds.width || !bounds.height) {
        setPosition(undefined);
        return;
      }
      const gutter = 8;
      const gap = 10;
      const center = rect.left - bounds.left + rect.width / 2;
      const left = Math.max(
        gutter,
        Math.min(center - el.offsetWidth / 2, bounds.width - el.offsetWidth - gutter),
      );
      const upper = rect.top - bounds.top - el.offsetHeight - gap;
      const lower = rect.bottom - bounds.top + gap;
      const above = upper >= gutter || lower + el.offsetHeight > bounds.height - gutter;
      const top = Math.max(
        gutter,
        Math.min(above ? upper : lower, bounds.height - el.offsetHeight - gutter),
      );
      const tip = Math.max(12, Math.min(center - left, el.offsetWidth - 12));
      setPosition((current) =>
        current?.left === left &&
        current.top === top &&
        current.tip === tip &&
        current.above === above
          ? current
          : { left, top, tip, above },
      );
    }

    place();
    const observer = new MutationObserver(place);
    observer.observe(board, { childList: true, subtree: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    if (document.activeElement === origin.current)
      el.querySelector<HTMLButtonElement>(".riftbound-move-destination")?.focus({
        preventScroll: true,
      });
    return () => {
      resize.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [source.id]);

  useEffect(() => {
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        !panel.current?.contains(target) &&
        !target.closest("[data-riftbound-card], .riftbound-arena-zone .is-destination")
      ) {
        onClose();
      }
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    return () => document.removeEventListener("pointerdown", dismissOutside, true);
  }, [onClose]);

  function dismiss() {
    onClose();
    origin.current?.focus({ preventScroll: true });
  }

  return (
    <section
      className="riftbound-move-popover"
      aria-label={m.title_actions({ title })}
      ref={panel}
      style={position ? { left: position.left, top: position.top, bottom: "auto" } : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
    >
      {position && (
        <span
          aria-hidden="true"
          className="riftbound-move-pointer"
          data-above={position.above}
          style={{ left: position.tip }}
        />
      )}
      <header>
        <strong>{title}</strong>
        {inspect && (
          <button
            type="button"
            aria-label={m.inspect_title({ title })}
            title={m.inspect_card()}
            onClick={() => {
              dismiss();
              inspect();
            }}
          >
            <BookOpen size={15} aria-hidden="true" />
          </button>
        )}
        <button type="button" aria-label={m.close_card_action()} onClick={dismiss}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <ul>
        {actions.map((move) => {
          const field = state.battlefields.find(
            (battlefield) => battlefield.id === move.destination,
          );
          const name = field
            ? matchCardName(field.cardId)
            : move.destination === `${viewerId}:base`
              ? "your base"
              : move.destination.endsWith(":base")
                ? "opponent base"
                : move.destination;
          const sameName =
            field &&
            state.battlefields.filter((battlefield) => matchCardName(battlefield.cardId) === name)
              .length > 1;
          return (
            <li key={move.destination}>
              <button
                type="button"
                className="riftbound-move-destination"
                disabled={disabled}
                onClick={() => onChoose(move)}
              >
                <MapPin size={15} aria-hidden="true" />
                {m.move_to()} {name}
                {sameName && ` (Battlefield ${state.battlefields.indexOf(field) + 1})`}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
