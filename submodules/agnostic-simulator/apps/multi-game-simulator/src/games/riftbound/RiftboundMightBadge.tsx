import type {
  RiftboundClientMatchStateV1,
  RiftboundClientCardV1,
  RiftboundClientCardDefinitionV1,
} from "@tcg/riftbound-tabletop";
import bronze from "./assets/might-bronze.svg";
import silver from "./assets/might-silver.svg";
import gold from "./assets/might-gold.svg";
import finishes from "./assets/might-finishes.json";
const printingFinishes: Readonly<Record<string, string>> = finishes;

import { riftboundArtworkSource } from "./card-art";
import { cardMight } from "./card-might";

export function mightFrameUrl(cardId: string, imageUrl?: string) {
  const finish =
    printingFinishes[cardId] ??
    printingFinishes[riftboundArtworkSource(imageUrl)?.split("?")[0] ?? ""];
  return finish === "silver" ? silver : finish === "gold" ? gold : bronze;
}

export function RiftboundMightBadge({
  card,
  definition,
  concealed = false,
  state,
}: {
  card: RiftboundClientCardV1;
  definition?: RiftboundClientCardDefinitionV1;
  concealed?: boolean;
  state?: RiftboundClientMatchStateV1;
}) {
  const might = concealed ? undefined : cardMight(card, definition, state);
  if (might === undefined) return null;
  const finish =
    printingFinishes[card.cardId] ?? printingFinishes[definition?.imageUrl?.split("?")[0] ?? ""];
  const frameUrl = mightFrameUrl(card.cardId, definition?.imageUrl);
  const adjustment = might - (definition?.might ?? might);
  return (
    <span
      className="riftbound-might-badge"
      role="img"
      aria-label={`${might} might${adjustment ? ` (${definition?.might ?? card.animationOverride?.might ?? "?"} ${definition?.might !== undefined ? "printed" : "declared"}, ${adjustment > 0 ? "+" : ""}${adjustment} adjustment)` : ""}`}
      data-digits={String(might).length}
      data-finish={finish ?? "bronze"}
      data-modified={adjustment > 0 ? "increased" : adjustment < 0 ? "decreased" : undefined}
    >
      <img src={frameUrl} alt="" draggable={false} aria-hidden="true" />
      <span>{might}</span>
      {!!adjustment && (
        <svg className="riftbound-might-change" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="45" />
          <path d={adjustment > 0 ? "M25 50h50M50 25v50" : "M25 50h50"} />
        </svg>
      )}
    </span>
  );
}
