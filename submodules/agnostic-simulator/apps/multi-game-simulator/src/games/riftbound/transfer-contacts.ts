import { createContext } from "react";

/** Renderers report measured transfers; accepted actions own the sound batch. */
export interface TransferContacts {
  signal?: AbortSignal;
  onReady: (movingIds: readonly string[]) => void;
  onLand: (id: string) => void;
}
export const RuneTransferContacts = createContext<
  Readonly<Record<string, TransferContacts>> | undefined
>(undefined);

export const BoardTransferContacts = createContext<TransferContacts | undefined>(undefined);

/** Match the renderer that owns the card's movement. */
export function transferRenderer(
  before: import("@tcg/riftbound-tabletop").RiftboundClientCardV1 | undefined,
  after: import("@tcg/riftbound-tabletop").RiftboundClientCardV1 | undefined,
): string {
  if ([before?.zone, after?.zone].includes("runes")) return `runes:${(after ?? before)!.ownerId}`;
  const board = new Set(["base", "play", "battlefieldTwo", "battlefieldThree"]);
  return before && after && board.has(before.zone) && board.has(after.zone) ? "board" : "cards";
}

export function sameFeedbackAnchor(
  before: import("@tcg/riftbound-tabletop").RiftboundClientCardV1,
  after: import("@tcg/riftbound-tabletop").RiftboundClientCardV1,
) {
  return (
    before.zone === after.zone &&
    before.ownerId === after.ownerId &&
    before.controllerId === after.controllerId &&
    before.locationId === after.locationId &&
    before.rotation === after.rotation &&
    before.position.x === after.position.x &&
    before.position.y === after.position.y
  );
}
