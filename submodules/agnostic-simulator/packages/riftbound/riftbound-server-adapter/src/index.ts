import { createRiftboundCatalogIndex, getRiftboundCardName } from "@tcg/riftbound-cards";
import type { RiftboundCatalog } from "@tcg/riftbound-types";
import type { CardsMaps, GameAdapter } from "@tcg/shared/game-adapter";
import type { RiftboundClientCardDefinitionV1 } from "@tcg/riftbound-tabletop";
import { createRiftboundApiAdapter } from "./api";
import {
  createRiftboundServerEngine,
  extractRiftboundCardsMaps,
  restoreRiftboundServerEngine,
  riftboundSnapshotFromClientAuthorityState,
  serializeRiftboundServerEngine,
} from "./engine";
export { riftboundDeckInterchangeAdapter } from "./deck-interchange";
export { createRiftboundAutomatedGameAdapter } from "./automated-adapter";
export { RIFTBOUND_AUTOMATED_PROFILE } from "./automated-engine";
export function createRiftboundGameAdapter(
  catalog: RiftboundCatalog,
  index = createRiftboundCatalogIndex(catalog),
): GameAdapter {
  const cardDefinitions = (cardsMaps: CardsMaps): Record<string, RiftboundClientCardDefinitionV1> =>
    Object.fromEntries(
      Object.values(cardsMaps.cardInstances).flatMap((publicId) => {
        const card = index.getCard(publicId);
        if (!card) throw new Error(`Unknown Riftbound card: ${publicId}`);
        return [
          [
            publicId,
            {
              name: getRiftboundCardName(publicId, card.name),
              cardType: card.cardType,
              domains: [...card.domains],
              tags: [...card.tags],
              keywords: [...card.keywords],
              might: card.might,
              energy: card.energy,
              power: card.power,
              mightBonus: card.mightBonus,
              effectText: card.effectTextPlain,
              rulesText: card.rulesTextPlain ?? card.effectTextPlain,
              imageUrl:
                card.printings.find((printing) => printing.id === publicId)?.imageUrl ??
                card.printings[0]?.imageUrl,
            },
          ],
        ];
      }),
    );
  return {
    ...createRiftboundApiAdapter(catalog, index),
    createServerEngine: async (input) =>
      createRiftboundServerEngine(input, cardDefinitions(input.cardsMaps)),
    serializeEngine: serializeRiftboundServerEngine,
    restoreEngine: restoreRiftboundServerEngine,
    extractCardsMapsFromSnapshot: extractRiftboundCardsMaps,
    adoptClientAuthoritySnapshot: async (input) => {
      if (input.serializedState == null) {
        if (!input.cardsMaps) return null;
        const engine = createRiftboundServerEngine(
          {
            gameSlug: "riftbound",
            seed: input.seed,
            player1Id: input.player1Id,
            player2Id: input.player2Id,
            cardsMaps: input.cardsMaps,
          },
          cardDefinitions(input.cardsMaps),
        );
        return serializeRiftboundServerEngine(engine, input.cardsMaps);
      }
      return riftboundSnapshotFromClientAuthorityState(
        input.serializedState,
        input.storedVersion,
        { player1Id: input.player1Id, player2Id: input.player2Id },
        input.cardsMaps,
      );
    },
  };
}
