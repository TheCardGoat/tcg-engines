import { createMockUnit, type GundamPlayerActions } from "@tcg/gundam-engine";

/** Check the definition only after it becomes visible to the acting player. */
export function visibleNumbers(player: GundamPlayerActions, zone: "hand" | "trash") {
  return (player.getView().zones.zones[`${zone}:${player.playerId}`]?.cards ?? []).map((card) => {
    if (card.faceDown || !card.definitionId) throw new Error(`Unexpected hidden card in ${zone}`);
    return card.definitionId;
  });
}

/** Give the expected draw a distinct definition. The instance ID stays hidden. */
export function drawFixture(size = 5) {
  const next = createMockUnit({ name: "Expected draw" });
  return { next, deck: [...Array.from({ length: size - 1 }, () => createMockUnit()), next] };
}
