/** Real catalog/deck fixtures for adapter and hosted-runtime conformance tests. */
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { tournamentDecks, type DeckList } from "@tcg/riftbound-engine";
import type { DeckEntry } from "@tcg/shared/game-adapter";
import type { ServerEngineCreateInput } from "@tcg/shared/game-engine";
import { createRiftboundAutomatedGameAdapter } from "../automated-adapter";
import { RIFTBOUND_AUTOMATED_PROFILE } from "../automated-engine";

export { riftboundCatalog };

/** Current Standard fixtures derived from the published pre-ban practice decks. */
function currentTestDeck(deck: DeckList): DeckList {
  const replacements: Record<string, string> = {
    "sfd-048-221": "ogn-044-298",
    "ogn-077-298": "ogn-047-298",
    "sfd-207-221": "ogn-278-298",
    "unl-215-219": "ogn-297-298",
  };
  return {
    ...deck,
    main: deck.main.map((id) => replacements[id] ?? id),
    battlefields: deck.battlefields.map((id) => replacements[id] ?? id),
  };
}
export const testAkaliDeck = currentTestDeck(tournamentDecks["gorica-akali"]!);
export const testYiDeck = currentTestDeck(tournamentDecks["ekpilot-master-yi"]!);

export function automatedRiftboundTestDeckEntries(deck: DeckList): DeckEntry[] {
  return [
    { cardId: deck.legend, qty: 1, sectionId: "legend" },
    ...[deck.champion, ...deck.main].map((cardId) => ({ cardId, qty: 1, sectionId: "main" })),
    ...deck.runes.map((cardId) => ({ cardId, qty: 1, sectionId: "rune" })),
    ...deck.battlefields.map((cardId) => ({ cardId, qty: 1, sectionId: "battlefield" })),
    ...(deck.sideboard ?? []).map((cardId) => ({ cardId, qty: 1, sectionId: "side" })),
  ];
}

export function createAutomatedRiftboundTestInput(
  options: {
    player1Id?: string;
    player2Id?: string;
    seed?: string;
  } = {},
): ServerEngineCreateInput {
  const first = testAkaliDeck;
  const second = testYiDeck;
  const player1Id = options.player1Id ?? "alice",
    player2Id = options.player2Id ?? "bob";
  const adapter = createRiftboundAutomatedGameAdapter(riftboundCatalog);
  const cardsMaps = adapter.buildCardInstances([
    { owner: player1Id, deck: automatedRiftboundTestDeckEntries(first) },
    { owner: player2Id, deck: automatedRiftboundTestDeckEntries(second) },
  ]);
  cardsMaps.deckDeclarationsByOwnerId = {
    [player1Id]: { chosenChampionId: first.champion },
    [player2Id]: { chosenChampionId: second.champion },
  };
  return {
    gameSlug: "riftbound",
    executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
    player1Id,
    player2Id,
    seed: options.seed ?? "official-seed",
    cardsMaps,
    firstTurnPlayerId: player1Id,
    formatId: "standard",
    seriesContext: {
      version: 1,
      battlefieldsByOwnerId: {
        [player1Id]: first.battlefields[0],
        [player2Id]: second.battlefields[0],
      },
    },
  };
}
