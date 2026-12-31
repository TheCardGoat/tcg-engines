import { lorcanaCardImageUrl } from "@tcg/lorcana-cards/project-images";
import type { PrintingImageSource } from "@tcg/lorcana-cards/printing-image";
import type {
  LorcanaCardDefinition,
  LorcanaProjectedBoardView,
  LorcanaProjectedCard,
} from "@tcg/lorcana-engine";
import type { SimulatorEntity, SimulatorTable, SimulatorZone } from "@tcg/simulator-contract";

type Printing = PrintingImageSource & Pick<LorcanaCardDefinition, "text">;
export type LorcanaTableView = { table: SimulatorTable; entities: SimulatorEntity[] };

const zoneRoles = {
  deck: "deck",
  hand: "hand",
  play: "battlefield",
  discard: "discard",
  inkwell: "resource",
  limbo: "custom",
} as const;

const zoneLabels = {
  deck: "Deck",
  hand: "Hand",
  play: "Play area",
  discard: "Discard",
  inkwell: "Inkwell",
  limbo: "Under cards",
} as const;

function projectCard(
  card: LorcanaProjectedCard,
  printingFor: (id: string) => Printing | undefined,
  language: string,
): SimulatorEntity {
  const hidden = card.hidden === true || !card.definitionId;
  const entity: SimulatorEntity = {
    id: card.id,
    ownerId: card.ownerId,
    kind: "card",
    title: "Face-down card",
    subtitle: "",
    face: hidden ? "hidden" : "public",
    states: [card.exerted ? "rested" : "ready"],
    traits: [],
    stats: [],
  };
  if (hidden) {
    entity.states.push("hidden");
    entity.backImageUrl =
      "https://new-cdn.lorcanito.com/public/lorcana/simulator/card-back/card-back.webp";
    return entity;
  }

  entity.kind = card.cardType === "character" ? "character" : "card";
  entity.title = card.fullName ?? "Card";
  entity.subtitle = card.cardType ?? "";
  entity.traits = [...(card.classifications ?? []), ...(card.keywords ?? [])];
  for (const [label, value] of [
    ["Cost", card.playCost],
    ["Strength", card.strength],
    ["Willpower", card.willpower],
    ["Lore", card.lore],
    ["Damage", card.damage],
  ] as const) {
    if (value !== undefined) entity.stats.push({ label, value: String(value) });
  }
  entity.accessibilityDescription = [
    card.exerted && "Exerted",
    card.drying && "Drying",
    card.damage && card.damage + " damage",
  ]
    .filter(Boolean)
    .join(", ");
  if (card.damage)
    entity.decorations = [
      {
        id: "damage",
        slot: "top-end",
        ariaLabel: card.damage + " damage",
        content: { kind: "text", text: String(card.damage) },
        tone: "negative",
      },
    ];
  if (card.atLocationId || card.stackParentId) entity.states.push("attached");
  const relationships = [];
  if (card.atLocationId)
    relationships.push({ id: "location", label: "At location", entityIds: [card.atLocationId] });
  if (card.cardsUnder?.length)
    relationships.push({ id: "under", label: "Cards underneath", entityIds: [...card.cardsUnder] });
  entity.details = { rules: [], relationships };
  const printing = card.definitionId && printingFor(card.definitionId);
  if (printing) {
    const url = lorcanaCardImageUrl(printing, language);
    if (url) entity.imageUrl = url;
    const rules = printing.text;
    entity.details.rules =
      typeof rules === "string"
        ? [{ id: "text", kind: "text", text: rules }]
        : (rules ?? []).map((rule, index) => ({
            id: String(index),
            kind: "ability",
            label: rule.title,
            text: rule.description ?? rule.title,
          }));
    entity.imageAspectRatio = 734 / 1024;
  }
  return entity;
}

/** The input is already scoped by the engine. Hidden cards never enter the catalog lookup. */
export function projectLorcanaTable(
  board: LorcanaProjectedBoardView,
  viewerId: string | null,
  printingFor: (id: string) => Printing | undefined,
  language = "en",
): LorcanaTableView {
  const cards = Object.values(board.cards);
  const zones: SimulatorZone[] = [];
  const bottom = viewerId ?? board.playerOrder[0];
  const seats = board.playerOrder.map((id, index) => {
    const player = board.players[id]!;
    for (const zone of ["play", "hand", "inkwell", "deck", "discard", "limbo"] as const) {
      const entityIds =
        zone === "deck"
          ? [player.deckTop, player.deckBottom].filter((v): v is string => typeof v === "string")
          : zone === "limbo"
            ? cards
                .filter((card) => card.zone === "limbo" && card.ownerId === id)
                .map((card) => card.id)
            : player[zone];
      zones.push({
        id: `${zone}:${id}`,
        ownerId: id,
        label: zoneLabels[zone],
        role: zoneRoles[zone],
        visibility: zone === "hand" ? "owner" : zone === "deck" ? "secret" : "public",
        entityIds: [...entityIds],
        count:
          zone === "deck"
            ? player.deckCount
            : zone === "hand"
              ? player.handCount
              : entityIds.length,
        hint: "",
      });
    }
    return {
      id,
      label: `Player ${index + 1}`,
      role: "human" as const,
      perspective: id === bottom ? ("bottom" as const) : ("top" as const),
      counters: [
        { label: "Lore", value: String(player.lore) },
        {
          label: "Ready ink",
          value: String(player.inkwell.filter((cardId) => !board.cards[cardId]?.exerted).length),
        },
        ...(player.inkDrops ? [{ label: "Ink drops", value: String(player.inkDrops) }] : []),
      ],
    };
  });
  return {
    table: {
      seats,
      zones,
      status: {
        activeSeatId: board.priorityPlayer ?? board.turnPlayer ?? "",
        turn: board.turnNumber,
        phase: board.phase ?? board.gameSegment ?? "",
        stateVersion: board.stateID,
      },
    },
    entities: cards.map((card) => projectCard(card, printingFor, language)),
  };
}
