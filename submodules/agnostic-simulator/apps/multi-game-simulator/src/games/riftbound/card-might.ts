import type {
  RiftboundClientCardV1,
  RiftboundClientCardDefinitionV1,
  RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";

/** Recorded tabletop values; damage and Empowered are not intrinsic might bonuses. */
export function mightBreakdown(
  card: RiftboundClientCardV1,
  definition?: RiftboundClientCardDefinitionV1,
  state?: RiftboundClientMatchStateV1,
) {
  const onBoard = ["base", "play", "battlefieldTwo", "battlefieldThree"].includes(card.zone);
  const gear =
    onBoard && state
      ? Object.values(state.cards)
          .filter((item) => item.attachedTo === card.id && item.face === "up")
          .reduce((sum, item) => sum + (state.cardDefinitions[item.cardId]?.mightBonus ?? 0), 0)
      : 0;
  return {
    printed: card.animationOverride?.might ?? definition?.might,
    override: card.mightOverride,
    buff: onBoard ? (card.buff ?? Math.min(1, Math.max(0, card.counters.buff ?? 0))) : 0,
    adjustment: onBoard ? (card.counters.might ?? 0) : 0,
    turn: onBoard ? (card.counters.might_turn ?? 0) : 0,
    gear,
  };
}
export function cardMight(
  card: RiftboundClientCardV1,
  definition?: RiftboundClientCardDefinitionV1,
  state?: RiftboundClientMatchStateV1,
): number | undefined {
  if (
    card.face !== "up" ||
    !(card.animationOverride?.cardType ?? definition?.cardType ?? "")
      .toLowerCase()
      .endsWith("unit") ||
    (definition?.might === undefined &&
      card.mightOverride === undefined &&
      card.animationOverride?.might === undefined)
  )
    return undefined;
  const parts = mightBreakdown(card, definition, state);
  return Math.max(
    0,
    (card.mightOverride ?? (parts.printed ?? 0) + parts.adjustment + parts.turn + parts.gear) +
      parts.buff,
  );
}

export function cardMightAdjustment(
  card: RiftboundClientCardV1,
  definition?: RiftboundClientCardDefinitionV1,
  state?: RiftboundClientMatchStateV1,
): number {
  const current = cardMight(card, definition, state);
  if (current === undefined) return 0;
  return current - (definition?.might ?? card.animationOverride?.might ?? current);
}

/** Manual calculator excluding temporary Buff markers, preserving an explicit zero override. */
export function cardMightForTotal(
  card: RiftboundClientCardV1,
  definition?: RiftboundClientCardDefinitionV1,
): number | undefined {
  return cardMight({ ...card, buff: 0, counters: { ...card.counters, buff: 0 } }, definition);
}
