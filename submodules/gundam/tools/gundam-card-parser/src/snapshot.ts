import type { RawGundamCard, RawSet } from "./types/scraper.ts";

export type ObservedSet = RawSet & { count: number };
export interface SnapshotManifest {
  source: string;
  scrapedAt: string;
  sets: ObservedSet[];
}

function stableImage(next: string | null, previous?: string | null) {
  // Bandai appends a six-digit site revision to every image at once.
  const path = (value: string) => value.replace(/\.webp\?\d{6}$/, ".webp");
  return previous && next && path(next) === path(previous) ? previous : next;
}

export function prepareSet(id: string, rows: RawGundamCard[], prior: RawGundamCard[]) {
  if (!rows.length) throw new Error("Empty publisher set " + id);
  const old = new Map(prior.map((card) => [card.id, card]));
  const ids = new Set<string>();
  const cards = rows.map((card) => {
    if (!card.code || !card.id || !card.name || !card.cardType || ids.has(card.id)) {
      throw new Error("Invalid or duplicate printing " + card.id + " in " + id);
    }
    ids.add(card.id);
    const previous = old.get(card.id);
    return {
      ...card,
      images: {
        small: stableImage(card.images.small, previous?.images.small),
        large: stableImage(card.images.large, previous?.images.large),
      },
    };
  });
  const missing = [...old.keys()].filter((key) => !ids.has(key));
  if (missing.length)
    throw new Error("Review missing printings in " + id + ": " + missing.join(", "));
  return cards.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

export function mergeSetList(prior: ObservedSet[], updates: ObservedSet[], partial: boolean) {
  const next = new Map(updates.map((set) => [set.id, set]));
  if (!updates.length || next.size !== updates.length)
    throw new Error("Empty or duplicate publisher set list");
  if (!partial) {
    const missing = prior.filter((set) => !next.has(set.id));
    if (missing.length)
      throw new Error("Review missing sets: " + missing.map((set) => set.id).join(", "));
    return updates;
  }
  const merged = new Map(prior.map((set) => [set.id, set]));
  for (const set of updates) merged.set(set.id, set);
  return [...merged.values()];
}

// Older slugs encode accents and Roman numerals differently. A changed slug
// must never create a second card or detach a hand-written test.
export function authoredFileNames(files: Iterable<[string, string]>) {
  const byNumber = new Map<string, string>();
  for (const [file, text] of files) {
    const number = text.match(/^  cardNumber:\s*"([^"]+)"/m)?.[1];
    if (!number) continue;
    if (byNumber.has(number)) throw new Error("Multiple definitions in one set for " + number);
    byNumber.set(number, file);
  }
  return byNumber;
}
