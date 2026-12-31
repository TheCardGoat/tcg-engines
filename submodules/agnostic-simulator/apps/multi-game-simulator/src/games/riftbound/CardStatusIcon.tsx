import atlas from "./assets/status-icons-v1.png";
import type { MarkerIconName } from "./card-marker-icons";
import type { TabletopMarker } from "./card-markers";

const cells: Partial<Record<MarkerIconName, number>> = {
  damage: 0,
  empowered: 1,
  tank: 2,
  ganking: 3,
  assault: 4,
  shield: 5,
  deflect: 6,
  backline: 7,
  deathknell: 8,
  weaponmaster: 9,
  hunt: 10,
  ambush: 11,
  hidden: 12,
  gear: 13,
  token: 14,
  counter: 15,
};

/** Original generated atlas; CSS crops one cell without stretching its aspect ratio. */
export function CardStatusIcon({ marker }: { marker: TabletopMarker }) {
  const cell = cells[marker.icon] ?? cells.counter!;
  return (
    <span className="riftbound-status-icon" aria-hidden="true">
      <span
        className="riftbound-status-icon-art"
        style={{
          backgroundImage: `url(${atlas})`,
          backgroundPosition: `${((cell % 4) * 100) / 3}% ${(Math.floor(cell / 4) * 100) / 3}%`,
        }}
      />
      {marker.value !== undefined && (
        <span className="riftbound-status-icon-value">{marker.value}</span>
      )}
    </span>
  );
}
