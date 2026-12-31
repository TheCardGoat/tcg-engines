import {
  getCard,
  hasCard,
  getPrintedCardRecord,
  hasPrintedCardRecord,
  printedCatalog,
} from "@tcg/alpha-clash-cards";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { CardFace, type SimulatorEntityVisualProps } from "@tcg/simulator-ui";
import type { ComponentProps } from "react";
import { cardArtwork } from "./components/Arena3D/card-artwork";
import { arenaAssets } from "./components/Arena3D/assets";
import type { LiveBoardCard } from "./components/board-types";

type FaceCard = Pick<
  LiveBoardCard,
  "instanceId" | "controller" | "faceDown" | "definitionId" | "name" | "imageUrl"
>;

/** All catalog reads are conditioned on the face this viewer is permitted to see. */
export function alphaClashPrintedCard(card: FaceCard) {
  const id = card.faceDown ? null : card.definitionId;
  const definition =
    id && hasPrintedCardRecord(id)
      ? getPrintedCardRecord(id)
      : id && hasCard(id)
        ? getCard(id)
        : undefined;
  const type = definition?.cardType;
  return {
    name: card.faceDown ? "Face-down card" : (card.name ?? definition?.name ?? "Card"),
    type: type ? type.charAt(0).toUpperCase() + type.slice(1) : "Card",
    cost: definition && "cost" in definition ? definition.cost : undefined,
    rules: definition?.text ?? "",
    attack: definition && "attack" in definition ? definition.attack : undefined,
    defense: definition && "defense" in definition ? definition.defense : undefined,
  };
}

export function alphaClashBoardCardEntity(card: FaceCard): SimulatorEntity {
  const printed = alphaClashPrintedCard(card);
  const stats = [
    { label: "Cost", value: printed.cost?.total },
    { label: "Attack", value: printed.attack },
    { label: "Defense", value: printed.defense },
  ].flatMap(({ label, value }) => (value === undefined ? [] : [{ label, value: String(value) }]));
  return {
    id: card.instanceId,
    title: printed.name,
    subtitle: printed.type,
    ownerId: card.controller,
    kind: "card",
    face: card.faceDown ? "hidden" : "public",
    imageUrl: cardArtwork(card),
    backImageUrl: arenaAssets.back,
    states: [],
    stats,
    traits: [],
    details: printed.rules
      ? { rules: [{ id: "printed-text", kind: "text", text: printed.rules }] }
      : undefined,
  };
}

export function AlphaClashCardFace({ entity, ...props }: ComponentProps<typeof CardFace>) {
  return (
    <CardFace as="div" embedded fill fullImageChrome="edge-to-edge" {...props} entity={entity} />
  );
}

export function AlphaClashEntityVisual({
  entity,
  density,
  className,
  faceProps,
}: SimulatorEntityVisualProps) {
  return (
    <div className={className}>
      <AlphaClashCardFace entity={entity} density={density} fill={false} {...faceProps} />
    </div>
  );
}

/** Opening and motion fixtures contain explicitly public catalog cards. */
export function renderAlphaClashCatalogFace(card: {
  id?: string;
  name: string;
  imageUrl?: string;
}) {
  const definitionId =
    card.id && hasPrintedCardRecord(card.id)
      ? card.id
      : (printedCatalog.find((entry) => entry.name === card.name)?.id ?? null);
  const entity = alphaClashBoardCardEntity({
    instanceId: card.id ?? card.name,
    faceDown: false,
    controller: "",
    definitionId,
    name: card.name,
    imageUrl: card.imageUrl,
  });
  return <AlphaClashCardFace entity={{ ...entity, imageUrl: card.imageUrl ?? entity.imageUrl }} />;
}
