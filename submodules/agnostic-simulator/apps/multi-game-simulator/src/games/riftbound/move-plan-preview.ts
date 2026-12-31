import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";

/** Private placement preview. Never changes readiness, control or engine state. */
export function previewMovePlan(
  state: RiftboundClientMatchStateV1,
  preview: RiftboundBoardInteraction["movePreview"],
): RiftboundClientMatchStateV1 {
  if (!preview) return state;
  const units = new Set(preview.cards);
  const moved = Object.values(state.cards).filter(
    (card) =>
      (units.has(card.id) || (card.attachedTo && units.has(card.attachedTo))) &&
      card.zone !== preview.zone,
  );
  if (!moved.length) return state;
  const cards = { ...state.cards };
  for (const card of moved) cards[card.id] = { ...card, zone: preview.zone };
  return { ...state, cards, zoneMightPreviews: undefined };
}
