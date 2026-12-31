import { Swords } from "lucide-react";
import type { ReactNode } from "react";
/** A screen-space frame shares the exact bounds used by the cards and hit areas. */
export function BattlefieldFrame({
  bounds,
  divider,
  edge,
  active,
  arriving,
  combatActive,
  showCombatLabel = false,
  children,
}: {
  bounds: { left: number; top: number; width: number; height: number };
  divider: number;
  edge: "left" | "right" | "center";
  active?: string;
  arriving: boolean;
  combatActive?: boolean;
  showCombatLabel?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className="riftbound-landscape-frame"
      style={bounds}
      data-edge={edge}
      data-combat-active={combatActive || undefined}
      data-active={active ? true : undefined}
      data-baron-arrival={arriving || undefined}
    >
      <div className="riftbound-field-row-divider" style={{ top: divider }} />
      <div className="riftbound-field-status" style={{ top: divider }}>
        {active &&
          (combatActive && !showCombatLabel ? (
            <span className="sr-only">{active}</span>
          ) : (
            <span className="riftbound-landscape-state">
              {showCombatLabel ? (
                <>
                  <Swords size={16} aria-hidden="true" />
                  <span className="sr-only">{active}</span>
                </>
              ) : (
                <>◆ {active}</>
              )}
            </span>
          ))}
        {children}
      </div>
    </div>
  );
}
