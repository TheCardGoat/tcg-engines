import type { GameEvent, PlayerId } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { AutomatedFlightHints } from "./ManualCardFlights";

/** Counts are public; opponent replacement slots never use private engine identities. */
export function hostedReplacementHints(
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  viewer: PlayerId,
): { owner: PlayerId; hints: AutomatedFlightHints } | undefined {
  const replacement = events.find(
    (event) => event.type === "handReplaced" && event.player && (event.amount ?? 0) > 0,
  );
  if (!replacement?.player) return;
  const owner = replacement.player;
  const previousHand = before.zoneOrder[`${owner}:hand`] ?? [];
  const nextHand = after.zoneOrder[`${owner}:hand`] ?? [];
  const returned =
    owner === viewer
      ? previousHand.filter((id) => !nextHand.includes(id))
      : previousHand.slice(-Math.min(replacement.amount!, previousHand.length));
  return {
    owner,
    hints: {
      replaceHand: true,
      departures: returned.map((id) => ({ id, owner, zone: "deck" })),
      arrivals: owner === viewer ? nextHand.filter((id) => !previousHand.includes(id)) : returned,
    },
  };
}
