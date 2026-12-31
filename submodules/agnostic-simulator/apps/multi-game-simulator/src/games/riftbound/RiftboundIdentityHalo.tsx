import type { CSSProperties } from "react";
import { legendColors } from "./domain-colors";

/** Owned by the portrait wrapper so its bounds follow the card, not the score. */
export function RiftboundIdentityHalo({
  domains,
  local = true,
}: {
  domains: readonly string[];
  local?: boolean;
}) {
  return (
    <span
      className="riftbound-identity-halo"
      role="img"
      aria-label={local ? "You have Focus" : "Opponent has Focus"}
      style={{ "--focus-color": legendColors(domains).focus } as CSSProperties}
    />
  );
}
