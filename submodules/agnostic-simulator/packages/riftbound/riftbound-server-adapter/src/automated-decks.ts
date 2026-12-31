import { z } from "zod";
import type { RiftboundCatalogIndex } from "@tcg/riftbound-cards";
import { gameplayCardsById } from "@tcg/riftbound-cards/gameplay";
import type { DeckList, GameConfig } from "@tcg/riftbound-engine";
import { deckIssues } from "@tcg/riftbound-engine/deck-validation";
import type { CardsMaps, DeckCard, DeckValidationContext } from "@tcg/shared/game-adapter";

const declarations = z.strictObject({
  chosenChampionId: z.string().min(1),
  additionalLegendIds: z.array(z.string().min(1)).optional(),
});

export function executableCardId(index: RiftboundCatalogIndex, id: string): string {
  const card = index.getCard(id);
  if (!card) throw new Error(`Unknown Riftbound catalog card: ${id}`);
  const definition = gameplayCardsById.get(card.canonicalId);
  if (!definition?.behavior) throw new Error(`Unsupported Riftbound card: ${card.canonicalId}`);
  return definition.id;
}

/** The registered main section includes the champion; native engine main excludes it. */
export function automatedDeck(
  index: RiftboundCatalogIndex,
  cards: readonly DeckCard[],
  context?: DeckValidationContext,
  banList?: GameConfig["banList"],
): DeckList {
  const declared = declarations.parse(context?.declarations);
  const sections = new Map<string, string[]>();
  for (const entry of cards) {
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 512)
      throw new Error("Invalid Riftbound deck quantity");
    if (
      !entry.sectionId ||
      !["legend", "main", "rune", "battlefield", "side"].includes(entry.sectionId)
    )
      throw new Error("Automated Riftbound requires explicit gameplay deck sections");
    const section = sections.get(entry.sectionId) ?? [];
    section.push(...Array<string>(entry.quantity).fill(executableCardId(index, entry.cardId)));
    sections.set(entry.sectionId, section);
  }
  const legend = sections.get("legend");
  if (legend?.length !== 1) throw new Error("Exactly one legend is required");
  const champion = executableCardId(index, declared.chosenChampionId);
  const main = [...(sections.get("main") ?? [])];
  const championIndex = main.indexOf(champion);
  if (championIndex < 0) throw new Error("The chosen champion must be registered in main");
  main.splice(championIndex, 1);
  const deck: DeckList = {
    legend: legend[0]!,
    champion,
    main,
    runes: sections.get("rune") ?? [],
    battlefields: sections.get("battlefield") ?? [],
    sideboard: sections.get("side") ?? [],
    ...(declared.additionalLegendIds
      ? { additionalLegends: declared.additionalLegendIds.map((id) => executableCardId(index, id)) }
      : {}),
  };
  const issues = deckIssues(deck, true, "standard", banList);
  if (issues.length) throw new Error(issues.join("; "));
  return deck;
}

export function deckFromMaps(
  index: RiftboundCatalogIndex,
  maps: CardsMaps,
  owner: string,
  banList?: GameConfig["banList"],
): DeckList {
  const instances = maps.owners[owner];
  if (!instances || new Set(instances).size !== instances.length)
    throw new Error("Invalid Riftbound deck owner instances");
  const cards: DeckCard[] = instances.map((instance) => {
    const cardId = maps.cardInstances[instance];
    if (!cardId) throw new Error("Riftbound deck instance has no card identity");
    return { cardId, quantity: 1, sectionId: maps.instanceSections?.[instance] };
  });
  return automatedDeck(
    index,
    cards,
    { declarations: maps.deckDeclarationsByOwnerId?.[owner] },
    banList,
  );
}

export function validateMapOwnership(maps: CardsMaps, seats: readonly [string, string]): void {
  if (!seats[0] || !seats[1] || seats[0] === seats[1])
    throw new Error("Two distinct seats are required");
  if (Object.keys(maps.owners).length !== 2 || seats.some((id) => !Object.hasOwn(maps.owners, id)))
    throw new Error("Riftbound cards must belong to exactly the two seated players");
  const owned = seats.flatMap((id) => maps.owners[id]!);
  if (
    new Set(owned).size !== owned.length ||
    owned.length !== Object.keys(maps.cardInstances).length
  )
    throw new Error("Duplicate or unowned Riftbound card instance");
  if (owned.some((id) => !Object.hasOwn(maps.cardInstances, id)))
    throw new Error("Unknown Riftbound owned card instance");
}
