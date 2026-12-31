import { IconSwords } from "@tabler/icons-react";
import type { SplitAllocation } from "./automated-board-interactions";
import type { DamageBadge } from "./showdown-view";

/** Match the two positions on the slider without covering the unit's face. */
export function RiftboundSplitBadge({ allocation }: { allocation?: SplitAllocation }) {
  if (!allocation) return null;
  return (
    <span className="riftbound-split-badge" data-position={allocation.position} aria-hidden="true">
      <IconSwords size={13} />
      {allocation.amount}
    </span>
  );
}

/** Show damage after effects; an unresolved replacement must not look like zero. */
export function RiftboundDamagePreview({ name, preview }: { name: string; preview: DamageBadge }) {
  const damage = preview.dealt;
  const outcome =
    damage === undefined || preview.defeat === "uncertain"
      ? "Effect pending"
      : preview.defeat === "yes"
        ? "Defeated"
        : damage === 0 && (preview.amount ?? 0) > 0
          ? "Prevented"
          : undefined;
  return (
    <>
      {preview.defeat === "yes" && <span className="riftbound-outcome-shade" aria-hidden="true" />}
      <span
        className="riftbound-outcome-label"
        role="img"
        data-defeat={preview.defeat}
        data-zero={damage === 0 || undefined}
        aria-label={`${name}: ${damage === undefined ? "damage pending" : `${damage} damage`}${outcome ? `, ${outcome}` : ""}`}
      >
        <span className="riftbound-outcome-damage">
          <IconSwords size={14} aria-hidden="true" />
          {damage ?? "?"}
          <span className="sr-only"> damage</span>
        </span>
        {outcome && outcome !== "Defeated" && (
          <span className="riftbound-outcome-status">{outcome}</span>
        )}
      </span>
    </>
  );
}
