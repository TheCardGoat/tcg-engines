import { createContext } from "react";
import { m } from "../../i18n/messages";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { useRiftboundPresentation } from "./card-localization";
import { CardInspectionLayout } from "@tcg/simulator-ui";
import type {
  RiftboundClientCardV1,
  RiftboundClientMatchStateV1,
  RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { RiftboundCardFace, cardRulesSource } from "./RiftboundCardFace";
import { RiftboundMightBadge } from "./RiftboundMightBadge";
import { CardMarkerIcon, CardMarkers } from "./CardMarkers";
import { CardTabletopControls } from "./CardTabletopControls";
import { tabletopMarkers } from "./card-markers";
import { cardMight, mightBreakdown } from "./card-might";
import { canInspectTabletopCard } from "./card-visibility";

import { RiftboundManualDecisionPanel } from "./RiftboundManualDecisionPanel";

import "./riftbound-inspection.css";

/** The arena supplies a preview action only for the matching, visible card instance. */
export const RiftboundCardPreviewContext = createContext<
  (source: { id: string; cardId: string }) => (() => void) | undefined
>(() => undefined);

function inspectionType(type: string | undefined) {
  switch (type?.toLowerCase()) {
    case "unit":
      return m.unit();
    case "spell":
      return m.spell();
    case "gear":
      return m.inspection_gear_type();
    case "battlefield":
      return m.battlefield();
    case "rune":
      return m.rune();
    case "legend":
      return m.legend();
    case "champion":
      return m.champion();
    default:
      return type ?? m.card();
  }
}

export function RiftboundCardInspection({
  card,
  state,
  viewerId,
  readOnly,
  disabled,
  dispatch,
  onClose,
  onInspect,
  onPlayAndHold,
  hiddenAction,
}: {
  hiddenAction?: { status?: string; play?: () => void };
  card?: RiftboundClientCardV1;
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  /** Automated play can keep priority even when manual tabletop edits are disabled. */
  onPlayAndHold?: () => void;
  onClose: () => void;
  onInspect: (id: string) => void;
} & (
  | { readOnly: true; disabled?: never; dispatch?: never }
  | {
      readOnly?: false;
      disabled: boolean;
      dispatch: (action: RiftboundClientMatchActionInputV1) => void;
    }
)) {
  const { entityFor, cardName, locale } = useRiftboundPresentation();
  // Never construct inspection content from a card hidden from this viewer.
  const visibleCard = canInspectTabletopCard(card, viewerId, state) ? card : undefined;
  const definition = visibleCard && state.cardDefinitions[visibleCard.cardId];
  const entity =
    visibleCard &&
    entityFor(visibleCard.face === "down" ? { ...visibleCard, face: "up" } : visibleCard, state);
  const host = visibleCard?.attachedTo ? state.cards[visibleCard.attachedTo] : undefined;
  const attachments = visibleCard
    ? Object.values(state.cards).filter(
        (gear) =>
          gear.attachedTo === visibleCard.id && canInspectTabletopCard(gear, viewerId, state),
      )
    : [];
  const markers = visibleCard ? tabletopMarkers(visibleCard, state) : [];
  const might = visibleCard && cardMight(visibleCard, definition, state);
  const parts = visibleCard && mightBreakdown(visibleCard, definition, state);
  const modifier = markers.find((marker) => marker.id === "might");
  const status = markers.filter(
    (marker) => !["damage", "might", "gear", "hidden"].includes(marker.id),
  );
  return (
    <RiftboundManualDecisionPanel
      opened={!!visibleCard}
      onClose={onClose}
      title={entity?.title ?? "Card inspection"}
      subtitle={
        visibleCard
          ? `${visibleCard.ownerId === viewerId ? m.you() : m.opponent()} · ${inspectionType(definition?.cardType)}`
          : undefined
      }
      className="riftbound-card-inspection-panel"
      closeOnClickOutside
    >
      {visibleCard && entity && (
        <CardInspectionLayout
          aspectRatio={entity.imageAspectRatio ?? 744 / 1039}
          artwork={
            <div
              className="riftbound-inspection-face"
              data-field={visibleCard.zone === "battlefields" || undefined}
            >
              <RiftboundCardFace entity={entity} fill as="div" fullImageChrome="edge-to-edge" />
              <RiftboundMightBadge state={state} card={visibleCard} definition={definition} />
              <CardMarkers card={visibleCard} state={state} />
            </div>
          }
        >
          {hiddenAction?.status && <p>{hiddenAction.status}</p>}
          {hiddenAction?.play && (
            <button
              type="button"
              className="riftbound-game-button"
              onClick={() => {
                onClose();
                hiddenAction.play?.();
              }}
            >
              {m.play_from_hidden()}
            </button>
          )}
          {onPlayAndHold && (
            <button type="button" className="riftbound-game-button" onClick={onPlayAndHold}>
              {m.play_and_hold()}
            </button>
          )}
          {(might !== undefined || !!visibleCard.counters.damage) && (
            <dl className="riftbound-inspect-stats">
              {might !== undefined && (
                <div>
                  <dt>
                    <CardMarkerIcon icon="might" /> {m.current_might()}
                  </dt>
                  <dd
                    data-modified={
                      modifier ? (Number(modifier.value) > 0 ? "up" : "down") : undefined
                    }
                  >
                    {might}
                  </dd>
                </div>
              )}
              {!!visibleCard.counters.damage && (
                <div>
                  <dt>
                    <CardMarkerIcon icon="damage" /> {m.damage_label()}
                  </dt>
                  <dd>{visibleCard.counters.damage}</dd>
                </div>
              )}
            </dl>
          )}
          {modifier?.value && parts && (
            <details className="riftbound-inspect-breakdown">
              <summary>{m.inspection_might_change({ value: modifier.value })}</summary>
              <dl>
                {(
                  [
                    [m.printed_might(), parts.printed],
                    [m.buff(), parts.buff],
                    [m.gear(), parts.gear],
                    [m.might_this_turn(), parts.turn],
                    [m.other(), parts.adjustment],
                  ] as const
                )
                  .filter(([, amount], index) => index === 0 || amount !== 0)
                  .map(([name, amount]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{amount}</dd>
                    </div>
                  ))}
              </dl>
            </details>
          )}
          {entity.details?.rules?.length ? (
            <section className="riftbound-inspect-rules" aria-label={m.card_rules()}>
              <h3>{m.card_rules()}</h3>
              <p>
                <RiftboundRulesText text={cardRulesSource(entity)} locale={locale} />
              </p>
            </section>
          ) : null}
          {visibleCard.hiddenAt && (
            <p className="riftbound-inspect-note">{m.private_inspection_hint()}</p>
          )}
          {status.length > 0 && (
            <ul className="riftbound-inspect-status" aria-label="Card status">
              {status.map((marker) => (
                <li key={marker.id} title={marker.label}>
                  <CardMarkerIcon icon={marker.icon} />
                  <span>
                    {marker.label.split(" · ")[0]}
                    <small>{marker.label.split(" · ")[1]}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {host && canInspectTabletopCard(host, viewerId, state) && (
            <div className="riftbound-inspect-host">
              <button type="button" onClick={() => onInspect(host.id)}>
                ← {cardName(host.cardId, state) ?? "Attached unit"}
              </button>
            </div>
          )}
          {attachments.length > 0 && (
            <section className="riftbound-inspect-gear" aria-label={m.attached_gear()}>
              <h3>
                {m.gear()} <span>{attachments.length}</span>
              </h3>
              <div className="riftbound-inspection-attachments">
                {attachments.map((gear) => (
                  <button
                    key={gear.id}
                    type="button"
                    onClick={() => onInspect(gear.id)}
                    aria-label={m.inspect_attached_gear({
                      name: cardName(gear.cardId, state) ?? m.gear(),
                    })}
                  >
                    <RiftboundCardFace
                      entity={entityFor(gear, state, gear.face === "up")}
                      as="div"
                    />
                    <span>{cardName(gear.cardId, state)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {!readOnly && visibleCard.ownerId === viewerId && (
            <div className="riftbound-inspect-actions">
              <CardTabletopControls
                key={visibleCard.id}
                card={visibleCard}
                state={state}
                disabled={disabled}
                dispatch={dispatch}
              />
            </div>
          )}
        </CardInspectionLayout>
      )}
    </RiftboundManualDecisionPanel>
  );
}
