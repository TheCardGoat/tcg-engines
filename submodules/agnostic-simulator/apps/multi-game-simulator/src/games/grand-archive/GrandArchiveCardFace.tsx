import { getGrandArchiveCard, allGrandArchiveCards } from "@tcg/grand-archive-cards";
import { grandArchiveCardPresentation } from "@tcg/grand-archive-server-adapter";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { CardFace } from "@tcg/simulator-ui";
import type { ComponentProps } from "react";

export function grandArchiveEntityWithPrintedDetails(entity: SimulatorEntity): SimulatorEntity {
  if (entity.face !== "public" || entity.details?.rules.length) return entity;
  const definitionId = entity.dataAttributes?.["data-definition-id"];
  const card = typeof definitionId === "string" ? getGrandArchiveCard(definitionId) : undefined;
  if (!card?.effect) return entity;
  return {
    ...entity,
    details: {
      ...entity.details,
      rules: [
        {
          id: "printed-text",
          kind: "text",
          text: card.effect.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1"),
        },
      ],
    },
  };
}

export function GrandArchiveCardFace({
  entity,
  printed,
  ...props
}: ComponentProps<typeof CardFace> & { printed?: boolean }) {
  const presented = grandArchiveCardPresentation(grandArchiveEntityWithPrintedDetails(entity));
  if (printed && presented.face === "public") {
    const imageUrl = presented.dataAttributes?.["data-ga-printed-image-url"];
    const ratio = presented.dataAttributes?.["data-ga-printed-image-aspect-ratio"];
    if (typeof imageUrl === "string") {
      presented.imageUrl = imageUrl;
      presented.imageAspectRatio = typeof ratio === "number" ? ratio : 5 / 7;
    }
    presented.decorations = [];
  }
  return <CardFace {...props} entity={presented} />;
}

/** A decklist or authored scene supplies a public printing, outside a match projection. */
export function renderGrandArchiveCatalogFace(card: {
  id: string;
  name: string;
  imageUrl?: string | null;
  imageLoading?: "lazy" | "eager";
}) {
  const definition =
    getGrandArchiveCard(card.id) ?? allGrandArchiveCards.find((entry) => entry.name === card.name);
  return (
    <GrandArchiveCardFace
      as="div"
      embedded
      fill
      density="full"
      imageLoading={card.imageLoading}
      fullImageChrome="edge-to-edge"
      entity={{
        id: card.id,
        title: card.name,
        subtitle: definition?.types.join(" · ") ?? "Card",
        kind: "card",
        ownerId: "",
        face: "public",
        states: [],
        stats: [],
        traits: [],
        imageUrl: card.imageUrl ?? undefined,
        dataAttributes: { "data-definition-id": definition?.canonicalId },
      }}
    />
  );
}
