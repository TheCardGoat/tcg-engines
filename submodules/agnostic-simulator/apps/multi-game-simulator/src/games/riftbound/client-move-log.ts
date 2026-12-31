import type { RiftboundAutomatedViewer } from "@tcg/riftbound-server-adapter/automated-view-contract";
import type { RiftboundClientMoveLogV1 } from "@tcg/riftbound-tabletop";

type EngineMoveLogEntry = NonNullable<RiftboundAutomatedViewer["game"]["moveLog"]>[number];

/** The engine projection already strips `private` for everyone but the actor, so a
 * present private variant means this viewer made the move. */
export function clientMoveLog(entry: EngineMoveLogEntry): RiftboundClientMoveLogV1 {
  const detail = entry.private ?? entry.public;
  return {
    sequence: entry.sequence,
    turn: entry.turn,
    playerId: entry.player,
    action: entry.action,
    audience: entry.private && detail.text !== entry.public.text ? "actor" : "public",
    text: detail.text,
    ...(entry.public.revealedCardId ? { revealedCardId: entry.public.revealedCardId } : {}),
    ...(detail.cardIds?.length ? { cardIds: [...detail.cardIds] } : {}),
    ...(detail.amount !== undefined ? { amount: detail.amount } : {}),
    ...(detail.location !== undefined ? { location: detail.location } : {}),
  };
}
