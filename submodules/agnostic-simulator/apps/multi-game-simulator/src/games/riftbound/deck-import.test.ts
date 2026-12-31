import { expect, it } from "vitest";
import { serializeRiftboundDeckJson } from "@tcg/riftbound-decks";
import { createGame, replayGame } from "@tcg/riftbound-engine";
import { practiceDecks, resolvePracticeDecks } from "./practice-decks";
import { RIFTBOUND_DEMO_DECK } from "./practice";
import { importedPracticeDeck, practiceDeckTemplate, readPracticeDeck } from "./deck-import";
import { createBotMatch, exportBotMatch } from "./bot-match";

it.each(practiceDecks)("imports $label through text and JSON with exact quantities", ({ deck }) => {
  const text = readPracticeDeck(practiceDeckTemplate(deck));
  const json = readPracticeDeck(serializeRiftboundDeckJson(text.document));
  for (const parsed of [text, json]) {
    const result = importedPracticeDeck(parsed.document, deck.champion);
    expect([...result.main].sort()).toEqual([...deck.main].sort());
    expect([...result.runes].sort()).toEqual([...deck.runes].sort());
    expect([...result.battlefields].sort()).toEqual([...deck.battlefields].sort());
    expect(result.champion).toBe(deck.champion);
    expect(result.legend).toBe(deck.legend);
  }
});

it("requires an explicit champion and removes exactly one registered copy", () => {
  const deck = {
    ...RIFTBOUND_DEMO_DECK,
    main: [RIFTBOUND_DEMO_DECK.champion, ...RIFTBOUND_DEMO_DECK.main.slice(1)],
  };
  const raw = practiceDeckTemplate(deck).replace(/^# Chosen Champion:.*\n/m, "");
  const parsed = readPracticeDeck(raw);
  expect(parsed.document.declarations?.chosenChampionId).toBeUndefined();
  expect(() => importedPracticeDeck(parsed.document, "")).toThrow("Choose a champion");
  const result = importedPracticeDeck(parsed.document, deck.champion);
  expect(result.main.filter((id) => id === deck.champion)).toHaveLength(1);
  expect(result.main).toHaveLength(39);
});

it("does not silently skip unknown text entries or accept invalid JSON printings", () => {
  const raw = practiceDeckTemplate(RIFTBOUND_DEMO_DECK);
  expect(() => readPracticeDeck(`${raw}\n[Main Deck]\n1 Missing Card\n`)).toThrow("unknown card");
  const parsed = readPracticeDeck(raw);
  const entry = parsed.document.boards.mainDeck[0]!;
  expect(() =>
    readPracticeDeck(
      JSON.stringify({
        ...parsed.document,
        boards: { ...parsed.document.boards, mainDeck: [{ ...entry, printingId: "wrong" }] },
      }),
    ),
  ).toThrow("Printing");
  expect(() => readPracticeDeck("{bad json")).toThrow("malformed");
  expect(() => readPracticeDeck(raw.replace(/^6 /m, "100000000000 "))).toThrow("quantities");
});

it("uses native legality and keeps sideboard cards out of the opening main deck", () => {
  const base = readPracticeDeck(practiceDeckTemplate(RIFTBOUND_DEMO_DECK));
  const wrongRunes = { ...base.document, boards: { ...base.document.boards, runes: [] } };
  expect(() => importedPracticeDeck(wrongRunes, RIFTBOUND_DEMO_DECK.champion)).toThrow("12 runes");
  const document = {
    ...base.document,
    boards: {
      ...base.document.boards,
      sideboard: [
        base.document.boards.mainDeck.find(
          (entry) => entry.canonicalId === RIFTBOUND_DEMO_DECK.champion,
        )!,
      ],
      bench: [base.document.boards.mainDeck[1]!],
    },
  };
  const deck = importedPracticeDeck(document, RIFTBOUND_DEMO_DECK.champion);
  expect(deck.sideboard).toHaveLength(document.boards.sideboard[0]!.quantity);
  expect(deck.main).toHaveLength(39);
  const players = resolvePracticeDecks([
    { kind: "custom", label: "My list", deck },
    "gorica-akali",
  ]);
  const match = createBotMatch(17, players);
  const trace = JSON.parse(exportBotMatch(match));
  expect(trace.config.players[0]).toEqual(deck);
  expect(replayGame(trace.config, trace.actions)).toEqual(
    createGame({ players, seed: 17, firstPlayer: "p1" }),
  );
});
