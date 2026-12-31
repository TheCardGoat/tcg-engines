import { gameplayCardsById } from "@tcg/riftbound-cards/gameplay";
import { shuffle } from "./random.ts";
import type { MatchState } from "./match.ts";
import { recordTournamentRuling } from "./tournament-error.ts";
import type { DeckList, PlayerId } from "./types.ts";
import type { StandardEvent } from "./standard-event.ts";

/** Officials supply an independent seed so a check never reveals the game shuffle. */
export function selectRandomDeckChecks(event: StandardEvent, seed: number): string[] {
  if (event.phase !== "started" || !Number.isSafeInteger(seed))
    throw new Error("Deck checks require a started event and an integer seed");
  const entrants = event.entrants.map((entry) => entry.id);
  return shuffle({ rng: seed >>> 0 || 0x9e3779b9 }, entrants).slice(
    0,
    Math.ceil(entrants.length / 10),
  );
}

/** Physical observations may include missing or extra cards in a single-card slot. */
export type PresentedDeck = Omit<DeckList, "champion" | "legend"> & {
  champion?: string | readonly string[];
  legend?: string | readonly string[];
};

export function mismatchedDeckElements(expected: DeckList, observed: PresentedDeck) {
  const sections = [
    "legend",
    "champion",
    "main",
    "runes",
    "battlefields",
    "sideboard",
    "additionalLegends",
  ] as const;
  function names(cards: string | readonly string[] | undefined) {
    const ids = typeof cards === "string" ? [cards] : (cards ?? []);
    return ids.map((id) => gameplayCardsById.get(id)?.name ?? `Unknown printing: ${id}`).sort();
  }
  return sections.filter((section) => {
    const a = names(expected[section]),
      b = names(observed[section]);
    return a.length !== b.length || a.some((name, index) => name !== b[index]);
  });
}

/** The judge identifies physical exceptions, including tokens without a catalog printing. */
export type DeckBoxItem =
  | { kind: "card"; cardId: string }
  | { kind: "eventPromo" | "token" | "damagedOfficialProxyOriginal"; cardId?: string };

export interface DeckBoxObservation {
  id: string;
  gameNumber: number;
  /** Physical registered copies already accounted for outside the loose items being inspected. */
  accountedFor: readonly string[];
  items: readonly DeckBoxItem[];
  discoveredBy: "owner" | "opponent" | "official";
}

/** Tournament 703.4.a.5 and 703.4.c. The returned slots identify the items to remove. */
export function inspectTournamentDeckBox(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  observation: DeckBoxObservation,
) {
  if (observation.gameNumber !== match.results.length + 1)
    throw Error("Inspect the current match game");
  const deck = match.registered[player];
  if (!deck || !["owner", "opponent", "official"].includes(observation.discoveredBy))
    throw Error("Identify the seated player and who discovered the items");
  const remaining = new Map<string, number>();

  for (const id of [
    deck.legend,
    deck.champion,
    ...deck.main,
    ...deck.runes,
    ...deck.battlefields,
    ...(deck.sideboard ?? []),
    ...(deck.additionalLegends ?? []),
  ]) {
    const name = gameplayCardsById.get(id)!.name;
    remaining.set(name, (remaining.get(name) ?? 0) + 1);
  }
  function useCopy(id: string) {
    const name = gameplayCardsById.get(id)?.name;
    if (!name) return false;
    const count = remaining.get(name) ?? 0;
    if (!count) return false;
    remaining.set(name, count - 1);
    return true;
  }
  for (const id of observation.accountedFor) useCopy(id);
  const remove: number[] = [];
  for (const [slot, item] of observation.items.entries()) {
    if (
      item.kind === "token" ||
      item.kind === "eventPromo" ||
      item.kind === "damagedOfficialProxyOriginal"
    )
      continue;
    if (item.kind !== "card" || !item.cardId) throw Error("Identify the inspected deck-box item");
    if (!gameplayCardsById.get(item.cardId)?.token && !useCopy(item.cardId)) remove.push(slot);
  }
  const afterOpening = match.phase === "playing";
  const upgrade =
    event.level === "professional" || (afterOpening && observation.discoveredBy !== "owner");
  const initial = !remove.length ? "none" : upgrade ? "gameLoss" : "warning";
  return {
    ...recordTournamentRuling(event, match, player, observation.id, "deckPresentation", initial),
    remove,
  };
}

/** A judge's observations at presentation and after the opponent's opportunity to shuffle. */
export interface PresentedPile<Seat = PlayerId> {
  presentedTo: Seat;
  ownerShuffle: "randomized" | "pileCountOnly" | "none";
  knownPositionAtPresentation: boolean;
  finalShuffle: "declined" | "opponent" | "judge";
  judgeSubstitutionApproved?: boolean;
  cardsAndSleevesUndamagedAndUnmarked: boolean;
}
export interface OpeningPresentation<Seat = PlayerId> {
  player: Seat;
  main: PresentedPile<Seat>;
  runes: PresentedPile<Seat>;
  sideboardPresentedTo?: Seat;
}

export function openingPresentationIssue(
  observation: OpeningPresentation,
  deck: DeckList,
  professional: boolean,
): string | undefined {
  const opponent = observation.player === "p1" ? "p2" : "p1";
  return inspectPresentedPiles(observation, opponent, !!deck.sideboard?.length, professional);
}

export function inspectPresentedPiles<Seat>(
  observation: OpeningPresentation<Seat>,
  opponent: Seat,
  hasSideboard: boolean,
  professional: boolean,
): string | undefined {
  for (const section of ["main", "runes"] as const) {
    const pile = observation[section];
    if (pile?.ownerShuffle !== "randomized" || pile.knownPositionAtPresentation !== false)
      return `Randomize the ${section} deck before presenting it; counting alone is insufficient`;
    if (pile.presentedTo !== opponent) return `Present the ${section} deck to the opponent`;
    if (pile.cardsAndSleevesUndamagedAndUnmarked !== true)
      return `Inspect the ${section} deck for damage or marks`;
    if (pile.finalShuffle === "judge" && !pile.judgeSubstitutionApproved)
      return "Confirm the judge granted the request to shuffle in the opponent's place";
    if (
      pile.finalShuffle !== "judge" &&
      pile.finalShuffle !== "opponent" &&
      (pile.finalShuffle !== "declined" || professional)
    )
      return `Confirm the opponent or approved judge shuffled the ${section} deck`;
  }
  if (hasSideboard && observation.sideboardPresentedTo !== opponent)
    return "Present the registered sideboard to the opponent";
}
