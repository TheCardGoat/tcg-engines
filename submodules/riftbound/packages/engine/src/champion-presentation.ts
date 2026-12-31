import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { hasCardKind, riftboundConstructedBan } from "@tcg/riftbound-types";
import type { DeckList, GameState, PlayerId } from "./types.ts";
import { nameInStandardSets } from "./standard-sets.ts";
import { shuffle } from "./random.ts";
import { relocate } from "./runtime.ts";
import { createInstance } from "./setup.ts";

export interface ChampionSearch {
  player: PlayerId;
  /** Judge-confirmed counts outside the randomized portion of the Main Deck. */
  knownTop: number;
  knownBottom: number;
}

export type ChampionCandidate =
  | { zone: "deck" | "hand"; card: string; cardId: string }
  | { zone: "sideboard"; slot: number; cardId: string };

/** Tournament 703.4.b. Only the authorized searcher receives these private choices. */
export function championCandidates(
  game: GameState,
  search: ChampionSearch,
  deck: DeckList,
  casual: boolean,
): ChampionCandidate[] {
  const p = game.players[search.player];
  const searchable =
    game.turn === 0 ? p.deck : p.deck.slice(search.knownTop, p.deck.length - search.knownBottom);
  const candidates: ChampionCandidate[] = [
    ...searchable.map((card) => ({ zone: "deck" as const, card, cardId: game.cards[card].cardId })),
    ...p.hand.map((card) => ({ zone: "hand" as const, card, cardId: game.cards[card].cardId })),
  ];
  if (casual || game.turn === 0)
    candidates.push(
      ...(p.sideboard ?? []).map((cardId, slot) => ({ zone: "sideboard" as const, slot, cardId })),
    );
  const registered = getGameplayCard(deck.champion).name;
  const legend = getGameplayCard(deck.legend);
  return candidates.filter(({ cardId }) => {
    const card = getGameplayCard(cardId);
    return casual
      ? hasCardKind(card, "unit") &&
          card.champion &&
          !card.token &&
          card.tags.some((tag) => legend.tags.includes(tag)) &&
          card.domains.every((domain) => legend.domains.includes(domain)) &&
          (!game.standardPolicy ||
            (!riftboundConstructedBan(card.name, "standard", game.standardPolicy.banList) &&
              (!game.standardPolicy.sets ||
                nameInStandardSets(card.name, game.standardPolicy.sets))))
      : card.name === registered;
  });
}

/** Returns whether the card taken from hand is owed a replacement draw. */
export function placeMissingChampion(
  game: GameState,
  search: ChampionSearch,
  candidate?: ChampionCandidate,
) {
  const p = game.players[search.player];
  // Capture the protected ends before removing a card. An opening correction may take a known card.
  const top = p.deck.slice(0, search.knownTop);
  const bottom = p.deck.slice(p.deck.length - search.knownBottom);
  if (candidate?.zone === "sideboard") {
    p.sideboard!.splice(candidate.slot, 1);
    p.chosenChampion = createInstance(game, candidate.cardId, search.player, "champion").id;
  } else if (candidate) {
    relocate(game, game.cards[candidate.card], "champion");
    p.chosenChampion = candidate.card;
  }
  const protectedIds = new Set([...top, ...bottom]);
  const randomized = p.deck.filter((id) => !protectedIds.has(id));
  const moved = candidate?.zone === "deck" ? candidate.card : undefined;
  p.deck = [
    ...top.filter((id) => id !== moved),
    ...shuffle(game, randomized),
    ...bottom.filter((id) => id !== moved),
  ];
  return candidate?.zone === "hand";
}
