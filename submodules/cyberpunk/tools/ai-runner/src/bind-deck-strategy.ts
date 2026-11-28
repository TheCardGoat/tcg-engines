import { withDeckProfile, type AIStrategy, type DeckStrategyProfile } from "@tcg/cyberpunk-engine";
import { resolveDeckProfile } from "@tcg/cyberpunk-utils";
import { isHeuristicAIStrategy } from "./heuristic-bot.ts";
import { createStructuredCatalog } from "./legal-decks.ts";

let catalog: ReturnType<typeof createStructuredCatalog> | undefined;

/** Main-deck slugs -> definition id copy counts (ids match FilteredCardView.definitionId). */
function ownDeckList(mainDeck: readonly string[]): Map<string, number> {
  catalog ??= createStructuredCatalog();
  const counts = new Map<string, number>();
  for (const slug of mainDeck) {
    const id = catalog.get(slug)?.id ?? slug;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export interface BindableDeck {
  readonly id?: string;
  readonly legends?: readonly string[];
  readonly mainDeck?: readonly string[];
}

/**
 * Bind an authored plan onto a seat. An authored fixture id wins; otherwise
 * the card bag is matched against the core-interaction signatures.
 */
export function bindStrategyToDeck(strategy: AIStrategy, deck: string | BindableDeck): AIStrategy {
  const deckId = typeof deck === "string" ? deck : deck.id;
  const cards =
    typeof deck === "string" ? undefined : [...(deck.legends ?? []), ...(deck.mainDeck ?? [])];
  const profile = resolveDeckProfile({ deckId, cards });
  if (isHeuristicAIStrategy(strategy)) {
    // The level 2 pilot rebuilds its inner greedy with the deck's plan and
    // learns its own list (a player knows their deck) for card counting.
    let bound = profile ? strategy.bindProfile(profile as DeckStrategyProfile) : strategy;
    if (typeof deck !== "string" && deck.mainDeck)
      bound = bound.bindDeckList(ownDeckList(deck.mainDeck));
    return bound;
  }
  if (!profile) return strategy;
  return profile ? withDeckProfile(strategy, profile as DeckStrategyProfile) : strategy;
}
