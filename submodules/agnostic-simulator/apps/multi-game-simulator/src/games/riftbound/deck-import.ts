import { allRiftboundCards, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { deckIssues, type DeckList } from "@tcg/riftbound-engine";
import {
  listRiftboundChosenChampions,
  parseRiftboundDeckJson,
  parseRiftboundDeckText,
  serializeRiftboundDeckText,
} from "@tcg/riftbound-decks";
import type { RiftboundDeckDocument, RiftboundDeckEntry } from "@tcg/riftbound-types";

const catalog = { cards: allRiftboundCards };
export const MAX_DECK_IMPORT_BYTES = 300_000;

export function readPracticeDeck(raw: string) {
  if (!raw.trim()) throw new Error("Paste a deck list or choose a file.");
  if (new TextEncoder().encode(raw).length > MAX_DECK_IMPORT_BYTES)
    throw new Error("Deck files must be smaller than 300 KB.");
  const parsed = raw.trimStart().startsWith("{")
    ? parseRiftboundDeckJson(raw, catalog)
    : parseRiftboundDeckText(raw, catalog);
  const skipped = parsed.warnings.filter((warning) => warning.includes("skipped unknown card"));
  if (skipped.length) throw new Error(skipped.join("\n"));
  const boards = parsed.document.boards;
  const entries = [
    ...(boards.legend ? [boards.legend] : []),
    ...boards.mainDeck,
    ...boards.runes,
    ...boards.battlefields,
    ...boards.sideboard,
    ...boards.bench,
  ];
  let count = 0;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 1000)
      throw new Error("Card quantities must be whole numbers from 1 to 1000.");
    count += entry.quantity;
    const card = riftboundCardsByCanonicalId.get(entry.canonicalId);
    if (!card) throw new Error(`Unknown card: ${entry.canonicalId}`);
    if (!card.printings.some((printing) => printing.id === entry.printingId))
      throw new Error(`Printing does not belong to ${card.name}.`);
  }
  if (count > 1000) throw new Error("A deck import can contain at most 1000 cards.");
  if (!boards.legend || boards.legend.quantity !== 1)
    throw new Error("Include exactly one card in [Legend].");
  const champions = listRiftboundChosenChampions(boards, catalog);
  const declared = parsed.document.declarations?.chosenChampionId;
  if (declared && !champions.some((card) => card.canonicalId === declared))
    throw new Error("The declared champion must be a matching Champion Unit in the main deck.");
  return { ...parsed, champions };
}

/** The platform list includes the chosen champion; the engine stores that copy separately. */
export function importedPracticeDeck(document: RiftboundDeckDocument, champion: string): DeckList {
  if (!champion) throw new Error("Choose a champion from the imported main deck.");
  if (
    !listRiftboundChosenChampions(document.boards, catalog).some(
      (card) => card.canonicalId === champion,
    )
  )
    throw new Error("Choose a matching Champion Unit from the main deck.");
  const expand = (entries: readonly RiftboundDeckEntry[]) =>
    entries.flatMap((entry) => Array<string>(entry.quantity).fill(entry.canonicalId));
  const main = expand(document.boards.mainDeck);
  const index = main.indexOf(champion);
  if (index < 0) throw new Error("The chosen champion must be included in [Main Deck].");
  main.splice(index, 1);
  const deck: DeckList = {
    legend: document.boards.legend!.canonicalId,
    champion,
    main,
    runes: expand(document.boards.runes),
    battlefields: expand(document.boards.battlefields),
    sideboard: expand(document.boards.sideboard),
  };
  const issues = deckIssues(deck);
  if (issues.length) throw new Error(issues.join("\n"));
  return deck;
}

export function practiceDeckTemplate(deck: DeckList): string {
  const entries = (ids: readonly string[]): RiftboundDeckEntry[] => {
    const counts = new Map<string, number>();
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
    return Array.from(counts, ([canonicalId, quantity]) => {
      const card = riftboundCardsByCanonicalId.get(canonicalId);
      if (!card?.printings[0]) throw new Error(`No catalog printing for ${canonicalId}.`);
      return { canonicalId, quantity, printingId: card.printings[0].id };
    });
  };
  return serializeRiftboundDeckText({
    schemaVersion: 2,
    game: "riftbound",
    name: "My practice deck",
    declarations: { chosenChampionId: deck.champion },
    boards: {
      legend: entries([deck.legend])[0]!,
      mainDeck: entries([deck.champion, ...deck.main]),
      runes: entries(deck.runes),
      battlefields: entries(deck.battlefields),
      sideboard: entries(deck.sideboard ?? []),
      bench: [],
    },
  });
}
