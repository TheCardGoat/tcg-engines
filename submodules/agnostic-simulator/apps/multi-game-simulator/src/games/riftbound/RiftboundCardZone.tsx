import { Layers, Trash2, CircleSlash } from "lucide-react";
import { RiftboundIdentityPortrait } from "./RiftboundIdentityPortrait";
import { useRiftboundPresentation } from "./card-localization";
import { CardMarkers } from "./CardMarkers";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { RiftboundAnnotations } from "./RiftboundAnnotations";
import type { CardGesture } from "./manual-interactions";
import { RiftboundMightBadge } from "./RiftboundMightBadge";
import { RiftboundCardTarget } from "./RiftboundCardTarget";
import { PointerDroppable } from "@tcg/simulator-ui";
import type { RiftboundClientMatchStateV1, RiftboundTableZone } from "@tcg/riftbound-tabletop";

import { orderedZoneCards } from "./arena-layout";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { actionStateDescription } from "./card-availability";

/** Public card rails share the hand's screen-space layer, never the board camera. */
export function RiftboundCardZone({
  grouped = false,
  state,
  player,
  zone,
  label,
  local,
  disabled,
  selected,
  onSelect,
  onGesture,
  onInspect,
  onMove,
  onBrowse,
  boardInteraction,
}: {
  grouped?: boolean;
  state: RiftboundClientMatchStateV1;
  player: string;
  zone: RiftboundTableZone;
  label: string;
  local: boolean;
  disabled: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onGesture?: CardGesture;
  onInspect: (id: string) => void;
  onMove: () => void;
  onBrowse: () => void;
  boardInteraction?: RiftboundBoardInteraction;
}) {
  const { entityFor, cardName } = useRiftboundPresentation();
  const cards = orderedZoneCards(state, player, zone);
  const identity = zone === "legend" || zone === "champion";
  const Face = identity ? RiftboundIdentityPortrait : CardFace;
  const pile = zone === "deck" || zone === "runeDeck" || zone === "discard" || zone === "banished";
  const hiddenPile = zone === "deck" || zone === "runeDeck";
  const Glyph = zone === "deck" ? Layers : zone === "discard" ? Trash2 : CircleSlash;
  const deckGesture = grouped && hiddenPile && local && !disabled && onGesture && cards.at(-1);
  const moveHere = grouped && !!selected && local && !disabled;
  const visible = pile ? cards.slice(-1) : cards;
  return (
    <PointerDroppable
      id={`zone:${player}:${zone}`}
      disabled={disabled || !local}
      className={`riftbound-card-zone zone-${zone}`}
      data-riftbound-pile={player + ":" + zone}
    >
      {({ isOver }) => (
        <div className={isOver ? "is-over" : ""}>
          <div className="riftbound-card-zone-label">
            <button
              type="button"
              aria-label={`Move selected card to ${local ? "your" : "opponent"} ${label}`}
              disabled={!selected || disabled || !local}
              onClick={onMove}
            >
              {label}
            </button>
            {(pile || zone === "runes") && (
              <button
                type="button"
                className="riftbound-zone-count"
                aria-label={`Browse ${local ? "your" : "opponent"} ${label}, ${cards.length} cards`}
                disabled={!moveHere && !deckGesture && (hiddenPile || !cards.length)}
                onClick={(event) => {
                  if (moveHere) onMove();
                  else if (deckGesture) onGesture(deckGesture.id, event);
                  else onBrowse();
                }}
              >
                {grouped && <Glyph aria-hidden size={16} />}
                {cards.length}
              </button>
            )}
          </div>
          <div className="riftbound-zone-cards">
            {!visible.length && (
              <button
                type="button"
                className="riftbound-empty-slot"
                aria-label={`Empty ${label}`}
                disabled={!selected || disabled || !local}
                onClick={onMove}
              />
            )}
            {visible.map((card) => {
              const concealed = hiddenPile || card.face === "down";
              return (
                <RiftboundCardTarget
                  key={card.id}
                  inspectable={!concealed}
                  id={`card:${card.id}`}
                  disabled={
                    boardInteraction ? !boardInteraction.canDrag(card.id) : disabled || !local
                  }
                  data-native-selected={boardInteraction?.selectedIds.has(card.id) || undefined}
                  data-activation={boardInteraction?.activationLabel?.(card.id)}
                  data-action-state={boardInteraction?.actionState(card.id)}
                  aria-description={
                    boardInteraction?.activationLabel?.(card.id) ??
                    actionStateDescription(boardInteraction?.actionState(card.id))
                  }
                  data-choice-verb={
                    boardInteraction?.candidateIds.has(card.id)
                      ? boardInteraction.candidateLabel
                      : undefined
                  }
                  data-native-candidate={boardInteraction?.candidateIds.has(card.id) || undefined}
                  transformBehavior="overlay-only"
                  className="riftbound-rail-card"
                  aria-label={concealed ? `${label} · hidden card` : cardName(card.cardId, state)}
                  onClick={(event) =>
                    identity && !concealed
                      ? (!event.shiftKey && boardInteraction?.onCard(card.id)) || onInspect(card.id)
                      : onGesture
                        ? onGesture(card.id, event)
                        : local && !disabled
                          ? onSelect(card.id)
                          : !concealed && onInspect(card.id)
                  }
                  onDoubleClick={() => !concealed && onInspect(card.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    if (onGesture) onGesture(card.id, event, true);
                    else onInspect(card.id);
                  }}
                  onKeyDownCapture={(event) => {
                    if (event.key === "Escape") onSelect(null);
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.stopPropagation();
                      if (identity && !concealed) {
                        if (event.shiftKey || !boardInteraction?.onCard(card.id))
                          onInspect(card.id);
                      } else if (boardInteraction && !event.shiftKey) {
                        if (!boardInteraction.onCard(card.id) && !concealed) onInspect(card.id);
                      } else if (!concealed && (event.shiftKey || disabled || !local))
                        onInspect(card.id);
                      else if (!disabled && local) onSelect(card.id);
                    }
                  }}
                >
                  {({ isDragging }) => (
                    <div
                      style={{
                        opacity: isDragging ? 0 : 1,
                        transform: `rotate(${card.rotation}deg)`,
                      }}
                    >
                      <Face
                        {...(identity
                          ? {
                              identityKind:
                                zone === "legend" ? ("legend" as const) : ("champion" as const),
                            }
                          : {})}
                        entity={entityFor(card, state, !concealed)}
                        fill
                        as="div"
                        fullImageChrome="edge-to-edge"
                        selected={selected === card.id}
                      />
                      <CardMarkers card={card} state={state} />
                      <RiftboundAnnotations
                        showCombatMarkers={false}
                        card={card}
                        concealed={concealed}
                        showXp={zone === "legend" && state.manual?.preferences[player]?.showXp}
                      />
                      {zone !== "discard" && zone !== "champion" && (
                        <RiftboundMightBadge
                          state={state}
                          card={card}
                          definition={state.cardDefinitions[card.cardId]}
                          concealed={concealed}
                        />
                      )}
                    </div>
                  )}
                </RiftboundCardTarget>
              );
            })}
          </div>
        </div>
      )}
    </PointerDroppable>
  );
}
