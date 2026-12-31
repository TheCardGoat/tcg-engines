import type { RiftboundBoardProfile } from "./board-layout";
import { BoardArtwork } from "@tcg/simulator-presentation/board-artwork";
import { useState } from "react";
import type { BattlefieldEnvironment as Environment } from "./battlefield-environments";

/** Screen-space scenery: perspective and lighting are already baked into these images.
 * Key by URL at the call site so failed/loaded state cannot leak between battlefields. */
export function BattlefieldEnvironment({
  environment,
  profile,
  bounds,
  mirrored,
  edge = "left",
  arriving = false,
}: {
  environment: Environment;
  profile: RiftboundBoardProfile["id"];
  mirrored: boolean;
  edge?: "left" | "right" | "center";
  arriving?: boolean;
  bounds: { left: number; top: number; width: number; height: number };
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const sources = environment.artwork[profile];
  const aspect = sources[0].width / sources[0].height;
  const artworkBounds = {
    width: Math.max(bounds.width, bounds.height * aspect),
    height: Math.max(bounds.height, bounds.width / aspect),
  };
  return (
    <div
      className="riftbound-field-environment"
      style={bounds}
      aria-hidden="true"
      data-status={status}
      data-edge={edge}
      data-baron-arrival={arriving || undefined}
    >
      {status !== "failed" && (
        <div
          style={{
            position: "absolute",
            left: (bounds.width - artworkBounds.width) / 2,
            top: (bounds.height - artworkBounds.height) / 2,
          }}
        >
          <BoardArtwork
            sources={sources}
            bounds={artworkBounds}
            mirrored={mirrored}
            onLoad={() => setStatus("ready")}
            onError={() => setStatus("failed")}
            style={{ opacity: status === "ready" ? 1 : 0 }}
          />
        </div>
      )}
    </div>
  );
}
