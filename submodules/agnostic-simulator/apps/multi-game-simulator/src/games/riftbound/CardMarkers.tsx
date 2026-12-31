import { RiftboundRulesText } from "./RiftboundRulesText";
import { Tooltip } from "@mantine/core";
import { sceneStatusMarkers } from "./card-marker-art";
import { CardStatusIcon } from "./CardStatusIcon";
import { CardMarkerBadge } from "./CardMarkerBadge";
import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { markerIcons, type MarkerIconName } from "./card-marker-icons";
import { tabletopMarkers, type TabletopMarker } from "./card-markers";

export function CardMarkerIcon({ icon }: { icon: MarkerIconName }) {
  const definition = markerIcons[icon];
  const fill = "fill" in definition && definition.fill;
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden="true"
      fillRule="evenodd"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {definition.paths.map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  );
}
/** The same marker model drives card overlays, canvas tokens, and inspection labels. */
export function CardMarkers({
  card,
  state,
  legend = false,
}: {
  card: RiftboundClientCardV1;
  state: RiftboundClientMatchStateV1;
  legend?: boolean;
}) {
  const allMarkers = tabletopMarkers(card, state);
  const markers = legend
    ? allMarkers
    : [
        ...sceneStatusMarkers(allMarkers),
        ...allMarkers.filter((marker) => marker.position === "center"),
      ];
  if (!markers.length) return null;
  return (
    <span className={`riftbound-card-markers${legend ? " is-legend" : ""}`}>
      {markers.map((marker) => (
        <Tooltip
          key={marker.id}
          label={
            <CardMarkerDescription marker={marker} rulesText={cardMarkerRulesText(card, state)} />
          }
          withinPortal
          multiline
          maw={280}
          openDelay={180}
          offset={26}
          color="#14252f"
          events={{ hover: true, focus: true, touch: true }}
        >
          <span
            data-kind={marker.id}
            data-position={marker.position}
            aria-label={marker.label}
            tabIndex={0}
            style={
              legend
                ? { background: marker.color }
                : marker.position === "edge"
                  ? {
                      left: `calc(6% + ${markers.filter((m) => m.position === "edge").findIndex((m) => m.id === marker.id) % 4} * (var(--card-status-size, 24px) + 3px))`,
                      bottom: `calc(20% + ${Math.floor(markers.filter((m) => m.position === "edge").findIndex((m) => m.id === marker.id) / 4)} * (var(--card-status-size, 24px) + 3px))`,
                    }
                  : undefined
            }
          >
            {legend ? (
              <>
                <CardMarkerIcon icon={marker.icon} />
                {marker.label}
              </>
            ) : marker.position === "edge" ? (
              <CardStatusIcon marker={marker} />
            ) : (
              <CardMarkerBadge marker={marker} />
            )}
          </span>
        </Tooltip>
      ))}
    </span>
  );
}

/** Include the source text for abilities granted by attached equipment. */
export function cardMarkerRulesText(
  card: RiftboundClientCardV1,
  state: RiftboundClientMatchStateV1,
) {
  return [
    state.cardDefinitions[card.cardId]?.rulesText,
    ...Object.values(state.cards)
      .filter((gear) => gear.attachedTo === card.id && gear.face === "up")
      .map((gear) => state.cardDefinitions[gear.cardId]?.effectText),
  ]
    .filter(Boolean)
    .join("\n");
}

// Short reminders from the catalog's English reminder text. Full ability text follows below.
const markerHelp: Record<string, string> = {
  tank: "This unit must be assigned combat damage first.",
  ganking: "This unit can move from battlefield to battlefield.",
  assault: "This unit has extra Might while it is an attacker: 1, or the shown number.",
  shield: "This unit has extra Might while it is a defender: 1, or the shown number.",
  deflect: "Opponents must pay extra Power to choose this unit with a spell or ability.",
  backline: "This unit must be assigned combat damage last.",
  deathknell: "This ability triggers when the unit dies.",
  weaponmaster:
    "When you play this unit, you may Equip one of your Equipment to it for 1 less Power, even if it is already attached.",
  hunt: "When this unit conquers or holds, gain 1 XP, or the shown amount.",
  ambush: "You may play this as a Reaction to a battlefield where you have units.",
  empowered: "This unit is Empowered. Its Empowered effects are active.",
  hidden: "This card is face down at a battlefield. Its identity is hidden from the opponent.",
  gear: "These gear cards are attached to this unit. Inspect the unit to see all attached gear.",
  token: "This is a token unit.",
};

export function CardMarkerDescription({
  marker,
  rulesText,
}: {
  marker: TabletopMarker;
  rulesText?: string;
}) {
  const lines =
    rulesText
      ?.split("\n")
      .filter((line) => line.trimStart().toLowerCase().startsWith(`[${marker.id}`)) ?? [];
  const hasReminder = lines.some((line) => line.includes("("));
  return (
    <>
      <strong>{marker.label}</strong>
      {!hasReminder && markerHelp[marker.id] && <div>{markerHelp[marker.id]}</div>}
      {[...new Set(lines)].map((line) => (
        <div key={line}>
          <RiftboundRulesText text={line} />
        </div>
      ))}
    </>
  );
}
