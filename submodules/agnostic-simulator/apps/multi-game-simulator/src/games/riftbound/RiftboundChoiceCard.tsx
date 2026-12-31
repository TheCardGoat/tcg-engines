import { type PileOrigin, RiftboundPileReveal } from "./RiftboundPileReveal";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { RiftboundCardFace } from "./RiftboundCardFace";
import { entityFor } from "./riftbound-entity";

/** Use the projected face for both selection and the accessible name. */
export function RiftboundChoiceCard({
  entity,
  label,
  badge,
  selected,
  disabled,
  onChoose,
  targetId,
  origin,
  index,
}: {
  entity: SimulatorEntity;
  label: string;
  badge?: number;
  selected?: boolean;
  disabled?: boolean;
  onChoose: () => void;
  targetId?: string;
  origin?: PileOrigin;
  index?: number;
}) {
  return (
    <button
      type="button"
      className="riftbound-prompt-card"
      data-testid={`choice-card:${targetId ?? entity.id}`}
      data-riftbound-card={targetId}
      title={label}
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onChoose}
    >
      <span
        className="riftbound-tray-card-art"
        style={{ aspectRatio: entity.imageAspectRatio ?? 744 / 1039 }}
      >
        <RiftboundPileReveal origin={origin} index={index} entity={entity}>
          <RiftboundCardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
        </RiftboundPileReveal>
        {badge !== undefined && <span className="riftbound-target-index">{badge}</span>}
      </span>
    </button>
  );
}

type Selection =
  | { multiple?: false; value: string; onChange: (id: string) => void; max?: never }
  | { multiple: true; value: string[]; onChange: (ids: string[]) => void; max?: number };

/** The manual tools use the already redacted tabletop projection. */
export function ManualCardChoices(
  props: Selection & {
    state: RiftboundClientMatchStateV1;
    cards: RiftboundClientCardV1[];
    label: string;
  },
) {
  const { cards, state, label } = props;
  if (!cards.length) return null;
  const selected = typeof props.value === "string" ? [props.value] : props.value;
  const toggle = (id: string) => {
    if (!props.multiple) {
      props.onChange(props.value === id ? "" : id);
    } else {
      const next = selected.includes(id)
        ? selected.filter((other) => other !== id)
        : [...selected, id];
      props.onChange(next);
    }
  };
  return (
    <div role="group" aria-label={label}>
      <strong>{label}</strong>
      <div className="riftbound-manual-card-options">
        {cards.map((card, index) => {
          const entity = entityFor(card, state);
          const chosen = selected.includes(card.id);
          return (
            <RiftboundChoiceCard
              key={card.id}
              entity={entity}
              origin={
                card.zone === "discard" || card.zone === "banished"
                  ? { player: card.ownerId, zone: card.zone }
                  : undefined
              }
              index={index}
              label={`${entity.title} · ${card.zone} · ${index + 1}`}
              badge={cards.length > 1 ? index + 1 : undefined}
              selected={chosen}
              disabled={!chosen && props.max !== undefined && selected.length >= props.max}
              onChoose={() => toggle(card.id)}
            />
          );
        })}
      </div>
    </div>
  );
}
