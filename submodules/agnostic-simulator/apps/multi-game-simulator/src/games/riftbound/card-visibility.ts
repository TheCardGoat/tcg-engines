import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
/** A hidden battlefield card can be privately inspected by its owner, never another seat. */
export function canInspectTabletopCard(
  card: RiftboundClientCardV1 | undefined,
  viewerId: string,
  state?: RiftboundClientMatchStateV1,
) {
  if (!card || card.cardId === "hidden") return false;
  if (state && !state.cardDefinitions[card.cardId]) return false;
  if (
    Object.values(state?.manual?.inspections ?? {}).some(
      (inspection) => inspection.actorId === viewerId && inspection.cards.includes(card.id),
    )
  )
    return true;
  return (
    !!card &&
    !["deck", "runeDeck"].includes(card.zone) &&
    (card.zone !== "hand" || card.ownerId === viewerId) &&
    (card.face === "up" || card.ownerId === viewerId)
  );
}
