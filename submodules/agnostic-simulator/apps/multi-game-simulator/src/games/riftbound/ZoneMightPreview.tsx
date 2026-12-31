import { Sword, Shield } from "lucide-react";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { battlefieldCard } from "./arena-layout";
import { useRiftboundPresentation } from "./card-localization";

type Preview = NonNullable<RiftboundClientMatchStateV1["zoneMightPreviews"]>[number];
export function zoneMightPreview(state: RiftboundClientMatchStateV1, player: string, zone: string) {
  const location =
    zone === "base"
      ? `${player}:base`
      : zone === "play"
        ? "battlefield:0"
        : zone === "battlefieldTwo"
          ? "battlefield:1"
          : "battlefield:2";
  return state.zoneMightPreviews?.find(
    (entry) => entry.player === player && entry.location === location,
  );
}
export function ZoneMightPreviewRows({
  state,
  preview,
  detailed = false,
}: {
  state: RiftboundClientMatchStateV1;
  preview?: Preview;
  detailed?: boolean;
}) {
  const { cardName } = useRiftboundPresentation();
  if (!preview) return null;
  const destinations = preview.destinations;
  const differs = destinations.some(
    (entry) =>
      entry.attack !== destinations[0]?.attack || entry.defense !== destinations[0]?.defense,
  );
  return (
    <div style={{ maxWidth: "75vw" }}>
      {(differs || detailed ? destinations : destinations.slice(0, 1)).map((entry) => {
        const zone =
          entry.location === "battlefield:0"
            ? "play"
            : entry.location === "battlefield:1"
              ? "battlefieldTwo"
              : "battlefieldThree";
        const field = battlefieldCard(state, zone);
        const name = field ? cardName(field.cardId, state) : "Battlefield";
        return (
          <div
            key={entry.location}
            style={{ display: "flex", alignItems: "center", gap: 12, padding: "3px 0" }}
          >
            {(differs || detailed) && (
              <span
                style={{
                  flex: 1,
                  maxWidth: 180,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {name}
              </span>
            )}
            <span
              aria-label={`Attacking: ${entry.attack} Might`}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <Sword size={15} aria-hidden />
              {entry.attack}
            </span>
            <span
              aria-label={`Defending: ${entry.defense} Might`}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <Shield size={15} aria-hidden />
              {entry.defense}
            </span>
          </div>
        );
      })}
    </div>
  );
}
