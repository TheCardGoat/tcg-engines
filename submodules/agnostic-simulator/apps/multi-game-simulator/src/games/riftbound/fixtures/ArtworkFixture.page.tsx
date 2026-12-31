import { useState } from "react";
import { reduceRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { RiftboundTabletop } from "../RiftboundTabletop";
import { createArtworkFixture } from "./artworkFixture";

export function RiftboundArtworkFixturePage() {
  const [state, setState] = useState(createArtworkFixture);
  return (
    <RiftboundTabletop
      state={state}
      viewerId="p1"
      sessionKey="artwork-review"
      onAction={(action) =>
        setState((current) => reduceRiftboundClientMatchStateV1(current, action))
      }
    />
  );
}
