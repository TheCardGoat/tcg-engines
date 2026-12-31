/** Public metadata only; engine implementations remain behind the adapter. */
import { fleshAndBloodDeckCardLibrary } from "@tcg/flesh-and-blood-cards/deck-library";
import { reviewFabPracticeDecks } from "@tcg/flesh-and-blood-engine/automation";
import {
  FAB_AUTOMATED_ACTION_STRATEGY_METADATA,
  type FabDeckFormat,
} from "@tcg/flesh-and-blood-engine/deck-catalog";

const formatIds = {
  "classic-constructed": "cc",
  "silver-age": "silverAge",
} as const satisfies Record<FabDeckFormat, string>;

const practiceDecks = reviewFabPracticeDecks(fleshAndBloodDeckCardLibrary)
  .filter(({ valid, historical }) => valid || historical)
  .map(({ deck, label }) => ({ id: deck.id, name: label, formatId: formatIds[deck.format] }));

export function getFabPracticeCatalog() {
  return {
    decks: practiceDecks,
    strategies: FAB_AUTOMATED_ACTION_STRATEGY_METADATA.filter((strategy) => !strategy.testOnly).map(
      ({ id, label, description }) => ({ id, label, description }),
    ),
  };
}
