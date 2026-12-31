import { implementedCards } from "@tcg/riftbound-cards/gameplay";
import type { Location } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";

export const riftboundCorrectionTokens = implementedCards.filter(
  (card) => card.token && ["unit", "gear"].includes(card.kind),
);

/** Shortcut locations are private to the seated player; the engine still validates each edit. */
export function canAddCorrectionToken(
  state: RiftboundClientMatchStateV1,
  viewerId: string,
  location: Location,
): boolean {
  if (
    state.terminal ||
    !state.players.includes(viewerId) ||
    (viewerId !== "p1" && viewerId !== "p2")
  )
    return false;
  if (location === `${viewerId}:base`) return true;
  const zone =
    location === "battlefield:0"
      ? "play"
      : location === "battlefield:1"
        ? "battlefieldTwo"
        : location === "battlefield:2"
          ? "battlefieldThree"
          : undefined;
  return !!zone && !!state.cards[location] && state.manual?.fields[zone]?.controllerId === viewerId;
}
