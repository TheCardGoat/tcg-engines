import { deckIssues, type DeckList } from "@tcg/riftbound-engine";
import type { CustomPracticeDeck } from "./practice-decks";

export const SAVED_PRACTICE_DECKS_KEY = "tcg:riftbound:practice-decks:v1";
export const SAVED_PRACTICE_DECKS_CHANGED = "riftbound-practice-decks-changed";
type DeckStorage = Pick<Storage, "getItem" | "setItem">;
export interface SavedPracticeDeck extends CustomPracticeDeck {
  savedId: string;
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const ids = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 1000 &&
  value.every((id) => typeof id === "string" && id.length > 0);

function parseDeck(value: unknown): DeckList | null {
  if (
    !record(value) ||
    typeof value.legend !== "string" ||
    typeof value.champion !== "string" ||
    !ids(value.main) ||
    !ids(value.runes) ||
    !ids(value.battlefields) ||
    (value.sideboard !== undefined && !ids(value.sideboard)) ||
    (value.additionalLegends !== undefined && !ids(value.additionalLegends))
  )
    return null;
  return {
    legend: value.legend,
    champion: value.champion,
    main: value.main,
    runes: value.runes,
    battlefields: value.battlefields,
    ...(value.sideboard === undefined ? {} : { sideboard: value.sideboard }),
    ...(value.additionalLegends === undefined
      ? {}
      : { additionalLegends: value.additionalLegends }),
  };
}

function storedEntries(storage: DeckStorage): unknown[] {
  const raw = storage.getItem(SAVED_PRACTICE_DECKS_KEY);
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!record(value) || value.schemaVersion !== 1 || !Array.isArray(value.decks))
    throw new Error("Unrecognized local deck library.");
  return value.decks;
}

function availableDecks(entries: unknown[]): SavedPracticeDeck[] {
  const result: SavedPracticeDeck[] = [];
  for (const entry of entries) {
    if (
      !record(entry) ||
      entry.kind !== "custom" ||
      typeof entry.savedId !== "string" ||
      !entry.savedId.startsWith("saved:") ||
      typeof entry.label !== "string" ||
      !entry.label.trim() ||
      result.some((deck) => deck.savedId === entry.savedId)
    )
      continue;
    const deck = parseDeck(entry.deck);
    if (!deck) continue;
    try {
      if (deckIssues(deck).length) continue;
      result.push({ kind: "custom", savedId: entry.savedId, label: entry.label, deck });
    } catch {
      /* An old list may no longer have executable card definitions. */
    }
  }
  return result;
}

export function loadSavedPracticeDecks(storage?: DeckStorage): {
  decks: SavedPracticeDeck[];
  warning: string | null;
} {
  if (!storage && typeof window === "undefined") return { decks: [], warning: null };
  try {
    const entries = storedEntries(storage ?? window.localStorage);
    const decks = availableDecks(entries);
    return {
      decks,
      warning:
        decks.length === entries.length
          ? null
          : "Some saved decks are invalid or no longer supported. They remain stored, but cannot be selected.",
    };
  } catch {
    return {
      decks: [],
      warning:
        "The local deck library could not be read. Existing saved data has not been changed.",
    };
  }
}

function identity(deck: DeckList): string {
  // Keep array order: it is part of seeded game reproducibility.
  return JSON.stringify({
    legend: deck.legend,
    champion: deck.champion,
    main: deck.main,
    runes: deck.runes,
    battlefields: deck.battlefields,
    sideboard: deck.sideboard ?? [],
    additionalLegends: deck.additionalLegends ?? [],
  });
}

/** Read the latest library before each write so another tab's completed imports survive. */
export function savePracticeDeck(
  imported: CustomPracticeDeck,
  storage?: DeckStorage,
): SavedPracticeDeck {
  const deck = parseDeck(imported.deck);
  if (!deck || deckIssues(deck).length) throw new Error("Only valid decks can be saved.");
  const target = storage ?? window.localStorage;
  const entries = storedEntries(target);
  const available = availableDecks(entries);
  const duplicate = available.find((entry) => identity(entry.deck) === identity(deck));
  if (duplicate) return duplicate;
  const name = imported.label.trim() || "Imported Riftbound deck";
  let label = name;
  for (let suffix = 2; available.some((entry) => entry.label === label); suffix++)
    label = `${name} (${suffix})`;
  const saved: SavedPracticeDeck = {
    kind: "custom",
    savedId: `saved:${crypto.randomUUID()}`,
    label,
    deck,
  };
  // Preserve unreadable entries instead of silently deleting them on the next import.
  target.setItem(
    SAVED_PRACTICE_DECKS_KEY,
    JSON.stringify({ schemaVersion: 1, decks: [...entries, saved] }),
  );
  return saved;
}
