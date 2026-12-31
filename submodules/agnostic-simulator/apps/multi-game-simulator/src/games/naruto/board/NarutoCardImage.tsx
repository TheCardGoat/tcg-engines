import { getCardById } from "@tcg-engines/naruto-cards";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { CardFace, type SimulatorEntityVisualProps } from "@tcg/simulator-ui";

import { printedCardDetails } from "../projection/entities";
import { cardImageUrl, CARD_BACK_URL } from "../projection/labels.ts";
import styles from "./cards.module.css";

export function NarutoCardFace({
  entity,
  density,
  className,
  faceProps,
  embedded,
}: SimulatorEntityVisualProps & { embedded?: boolean }) {
  return (
    <div data-naruto-card="" className={[styles.cardVisual, className].filter(Boolean).join(" ")}>
      <CardFace
        entity={entity}
        as="div"
        embedded={embedded}
        density={density}
        fill
        fullImageChrome="edge-to-edge"
        {...faceProps}
      />
    </div>
  );
}

export function NarutoCardImage({
  cardId,
  title,
  className,
}: {
  /** Only a card visible to this viewer has an id here. */
  cardId?: string;
  title?: string;
  className?: string;
}) {
  const card = cardId ? getCardById(cardId) : undefined;
  const entity: SimulatorEntity = {
    id: cardId ?? "hidden",
    face: cardId ? "public" : "hidden",
    title: cardId ? (title ?? card?.nameEn ?? cardId) : "Hidden card",
    subtitle: card?.cardType.replaceAll("_", " ") ?? "",
    kind: "card",
    ownerId: "",
    states: [],
    stats: [
      { label: "Power", value: card?.power },
      { label: "Health", value: card?.health },
      { label: "Damage", value: card?.damage },
    ].flatMap(({ label, value }) => (value == null ? [] : [{ label, value: String(value) }])),
    traits: [...(card?.traits ?? [])],
    backImageUrl: CARD_BACK_URL,
    imageUrl: cardId ? cardImageUrl(cardId) : undefined,
    details: printedCardDetails(card),
  };
  return <NarutoCardFace embedded entity={entity} density="compact" className={className} />;
}
