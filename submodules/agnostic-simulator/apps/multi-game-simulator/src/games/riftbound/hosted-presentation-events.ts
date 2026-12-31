import type { RiftboundAutomatedViewer } from "@tcg/riftbound-server-adapter/automated-view-contract";

/** Snapshots establish a baseline. Only a forward live update can produce effects. */
export function hostedPresentationEvents(
  before: RiftboundAutomatedViewer | null,
  after: RiftboundAutomatedViewer,
  kind: "game_joined" | "state_sync" | "state_update",
) {
  const previous = before?.presentation;
  const current = after.presentation;
  if (
    kind !== "state_update" ||
    !before ||
    !previous ||
    !current ||
    after.stateVersion <= before.stateVersion ||
    current.lastEventSequence < previous.lastEventSequence ||
    before.actorIdsByPlayer.p1 !== after.actorIdsByPlayer.p1 ||
    before.actorIdsByPlayer.p2 !== after.actorIdsByPlayer.p2
  )
    return [];
  const seen = new Set<number>();
  return current.events
    .filter((event) => {
      if (
        event.sequence <= previous.lastEventSequence ||
        event.sequence > current.lastEventSequence ||
        seen.has(event.sequence)
      )
        return false;
      seen.add(event.sequence);
      return true;
    })
    .sort((a, b) => a.sequence - b.sequence);
}
