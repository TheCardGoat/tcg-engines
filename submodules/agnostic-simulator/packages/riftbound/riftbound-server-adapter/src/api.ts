import { RIFTBOUND_CORRECTION_MOVE_TYPES } from "@tcg/riftbound-engine/correction-types";
import { createRiftboundCatalogIndex, getRiftboundCardName } from "@tcg/riftbound-cards";
import {
  inspectRiftboundDeckRegistration,
  listRiftboundChosenChampions,
  partitionRiftboundDeckEntries,
} from "@tcg/riftbound-decks";
import type {
  CardsMaps,
  DeckBuildInput,
  DeckCard,
  DeckFormatResult,
  GameAdapter,
} from "@tcg/shared/game-adapter";
import type { RiftboundBanList, RiftboundCatalog } from "@tcg/riftbound-types";
import { riftboundDeckInterchangeAdapter } from "./deck-interchange";
import { extractRiftboundCardsMaps } from "./snapshot";
import { nextRiftboundGameContext } from "./series-context";
import { createRiftboundStandardPregame } from "./standard-preparation";

export { riftboundDeckInterchangeAdapter } from "./deck-interchange";

export function createRiftboundApiAdapter(
  catalog: RiftboundCatalog,
  index = createRiftboundCatalogIndex(catalog),
  banList?: RiftboundBanList,
): GameAdapter {
  const cardPublicId = (cardId: string) => index.getCard(cardId)?.canonicalId ?? cardId;

  return {
    slug: "riftbound",
    metadata: {
      projectionVersion: 1,
      capabilities: { colors: true, deckLists: true, archetypes: false },
      facets: [
        {
          type: "legend",
          label: "Legend",
          pluralLabel: "Legends",
          kind: "identity",
          order: 1,
          ranking: { specialistSkill: false, mastery: false },
        },
      ],
      projectDeck(deck) {
        const legends = new Map(
          deck.flatMap((entry) => {
            const card = index.getCard(entry.canonicalId ?? entry.cardId);
            if (
              !card ||
              !card.cardType.toLowerCase().split(/\s+/).includes("legend") ||
              entry.quantity <= 0
            )
              return [];
            return [[card.canonicalId, card] as const];
          }),
        );
        const cards = [...legends.values()];
        const colors = [...new Set(cards.flatMap((card) => card.domains))].sort();
        return {
          schemaVersion: 1,
          projectionVersion: 1,
          game: "riftbound",
          cardCount: deck.reduce((n, entry) => n + entry.quantity, 0),
          colors,
          facets:
            cards.length === 1
              ? [
                  {
                    type: "legend",
                    key: cards[0]!.canonicalId,
                    label: getRiftboundCardName(cards[0]!.canonicalId, cards[0]!.name),
                    colors,
                    members: [
                      {
                        cardId: cards[0]!.canonicalId,
                        label: getRiftboundCardName(cards[0]!.canonicalId, cards[0]!.name),
                        colors,
                        imageUrl: cards[0]!.printings[0]?.imageUrl,
                      },
                    ],
                  },
                ]
              : [],
        };
      },
      normalizeTemplate: (deck) => [...deck],
      normalizeSynergy: (deck) => [...deck],
    },
    pregame: createRiftboundStandardPregame(catalog),
    derivePracticePregameDeclarations: (deck) => {
      // A hosted practice seat without a saved deck document (bot fixture,
      // pasted deck text) still needs a chosen champion before Standard
      // preparation can run. Offer the first candidate from the same
      // champion list the deck importer validates against — Champion Units
      // in the registered main deck matching the Legend's identity — so the
      // preparation pool materializes the battlefield context the
      // automated engine requires. Decks without a usable list return
      // undefined and keep skipping preparation, exactly as before.
      const boards = partitionRiftboundDeckEntries(
        {
          mainboard: deck.map((entry) => ({
            canonicalId:
              entry.canonicalId ?? index.getCard(entry.cardId)?.canonicalId ?? entry.cardId,
            printingId: entry.printingId ?? entry.cardId,
            quantity: entry.quantity,
          })),
        },
        catalog,
      );
      const [champion] = listRiftboundChosenChampions(boards, catalog);
      return champion ? { chosenChampionId: champion.canonicalId } : undefined;
    },
    // Classify this game's correction commands even when callers resolve the default profile.
    correctionModePolicy: { moveTypes: RIFTBOUND_CORRECTION_MOVE_TYPES, pauseNormalPlay: false },
    nextGameContext: nextRiftboundGameContext,
    proposalPolicy: { consentFor: () => "opponent" },
    deckInterchange: riftboundDeckInterchangeAdapter,
    extractCardsMapsFromSnapshot: extractRiftboundCardsMaps,
    adoptClientAuthoritySnapshot: async (input) => {
      const { createRiftboundGameAdapter } = await import("./index");
      return (
        createRiftboundGameAdapter(catalog, index).adoptClientAuthoritySnapshot?.(input) ?? null
      );
    },

    createGameId: () => `riftbound-game-${crypto.randomUUID()}`,

    generateUserName: (gameProfileId) => `player-${gameProfileId.slice(0, 6)}`,

    buildCardInstances(decks: ReadonlyArray<DeckBuildInput>): CardsMaps {
      const cardInstances: Record<string, string> = {};
      const owners: Record<string, string[]> = {};
      const instanceSections: Record<string, string> = {};
      const printingIdByInstanceId: Record<string, string> = {};
      let hasSections = false;
      for (const { owner, deck } of decks) {
        const instances: string[] = [];
        let ordinal = 0;
        for (const entry of deck) {
          for (let copy = 0; copy < entry.qty; copy += 1) {
            const instanceId = `${owner}-instance-${ordinal++}`;
            cardInstances[instanceId] = entry.cardId;
            if (entry.printingId) printingIdByInstanceId[instanceId] = entry.printingId;
            instances.push(instanceId);
            if (entry.sectionId) {
              instanceSections[instanceId] = entry.sectionId;
              hasSections = true;
            }
          }
        }
        owners[owner] = instances;
      }
      return {
        cardInstances,
        owners,
        ...(hasSections ? { instanceSections } : {}),
        ...(Object.keys(printingIdByInstanceId).length
          ? { presentation: { printingIdByInstanceId } }
          : {}),
      };
    },

    getCardById(publicId) {
      const card = index.getCard(publicId);
      return card
        ? {
            publicId,
            colors: card.domains,
            label: getRiftboundCardName(card.canonicalId, card.name),
            imageUrl:
              card.printings.find((printing) => printing.id === publicId)?.imageUrl ??
              card.printings[0]?.imageUrl,
          }
        : null;
    },

    getCanonicalCardId: (publicId) => index.getCard(publicId)?.canonicalId ?? null,

    validateDeckForFormat(
      formatId: string,
      deck: ReadonlyArray<DeckCard>,
      context,
    ): DeckFormatResult {
      if (formatId !== "standard") throw new Error(`Unknown Riftbound format: ${formatId}`);
      const entries = deck.map(({ cardId, quantity, sectionId }) => ({
        canonicalId: cardPublicId(cardId),
        printingId: cardId,
        quantity,
        sectionId,
      }));
      const boards = partitionRiftboundDeckEntries(
        {
          mainboard: entries.filter((entry) => entry.sectionId !== "side"),
          sideboard: entries.filter((entry) => entry.sectionId === "side"),
        },
        catalog,
      );
      const chosenChampionId = context?.declarations?.chosenChampionId;
      const issues = inspectRiftboundDeckRegistration(
        boards,
        typeof chosenChampionId === "string" ? chosenChampionId : null,
        catalog,
        "standard",
        banList,
      );
      return {
        formatId,
        label: "Standard",
        valid: issues.length === 0,
        rules:
          issues.length === 0
            ? [
                {
                  kind: "riftbound-deck",
                  passed: true,
                  message: "Deck satisfies Riftbound structure",
                },
              ]
            : issues.map((issue) => ({
                kind: issue.code.toLowerCase(),
                passed: false,
                message: issue.message,
              })),
      };
    },
  };
}
