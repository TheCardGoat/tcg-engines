import { expect, it } from "vitest";
import { practiceDecks, type CustomPracticeDeck } from "./practice-decks";
import {
  loadSavedPracticeDecks,
  savePracticeDeck,
  SAVED_PRACTICE_DECKS_KEY,
} from "./saved-practice-decks";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
const imported = (index = 0): CustomPracticeDeck => ({
  kind: "custom",
  label: "My list",
  deck: practiceDecks[index]!.deck,
});

it("reloads exact deck contents and avoids duplicate imports", () => {
  const target = storage();
  const saved = savePracticeDeck(imported(), target);
  const duplicate = savePracticeDeck({ ...imported(), label: "Another file name" }, target);
  expect(duplicate.savedId).toBe(saved.savedId);
  expect(loadSavedPracticeDecks(target)).toEqual({ decks: [saved], warning: null });
  expect(saved.deck).toEqual(imported().deck);
});

it("merges completed writes and disambiguates different lists with the same name", () => {
  const target = storage();
  savePracticeDeck(imported(), target);
  // A second tab uses the latest storage value, not its earlier rendered library.
  savePracticeDeck(imported(1), target);
  savePracticeDeck(imported(2), target);
  expect(loadSavedPracticeDecks(target).decks.map((deck) => deck.label)).toEqual([
    "My list",
    "My list (2)",
    "My list (3)",
  ]);
});

it("keeps unreadable library data intact", () => {
  const target = storage();
  for (const raw of ["{bad", JSON.stringify({ schemaVersion: 99, decks: [] })]) {
    target.setItem(SAVED_PRACTICE_DECKS_KEY, raw);
    expect(loadSavedPracticeDecks(target).warning).toContain("could not be read");
    expect(() => savePracticeDeck(imported(), target)).toThrow();
    expect(target.getItem(SAVED_PRACTICE_DECKS_KEY)).toBe(raw);
  }
});

it("skips invalid or unsupported entries without deleting them on save", () => {
  const target = storage();
  const saved = savePracticeDeck(imported(), target);
  const invalid = {
    ...saved,
    savedId: "saved:old",
    deck: { ...saved.deck, legend: "missing-card" },
  };
  target.setItem(
    SAVED_PRACTICE_DECKS_KEY,
    JSON.stringify({ schemaVersion: 1, decks: [invalid, saved, { deck: null }] }),
  );
  const loaded = loadSavedPracticeDecks(target);
  expect(loaded.decks).toEqual([saved]);
  expect(loaded.warning).toContain("no longer supported");
  savePracticeDeck(imported(1), target);
  expect(JSON.parse(target.getItem(SAVED_PRACTICE_DECKS_KEY)!).decks).toContainEqual(invalid);
});

it("reports inaccessible storage and propagates failed saves", () => {
  const blocked = {
    getItem: () => {
      throw new Error("Access denied");
    },
    setItem: () => {},
  };
  expect(loadSavedPracticeDecks(blocked).warning).toBeTruthy();
  expect(() =>
    savePracticeDeck(imported(), {
      getItem: () => null,
      setItem: () => {
        throw new Error("Quota exceeded");
      },
    }),
  ).toThrow("Quota exceeded");
});
