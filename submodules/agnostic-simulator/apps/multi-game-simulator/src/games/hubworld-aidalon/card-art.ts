import { buildMountedHref } from "../../routes/router-paths";

export function cardFaceUrl(card?: { id: string; image?: string } | null): string | undefined {
  return card?.image
    ? buildMountedHref(`/hubworld-aidalon/simulator/art/${encodeURIComponent(card.id)}`)
    : undefined;
}

export function skyrailArtUrl(
  prop:
    | "frame"
    | "key"
    | "switch"
    | "sign"
    | "carriage"
    | "station"
    | "railcar"
    | "punch"
    | "districts"
    | "ticket-identity"
    | "ticket-priority"
    | "symbols",
) {
  return buildMountedHref(`/hubworld-aidalon/simulator/art/skyrail-${prop}`);
}
