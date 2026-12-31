import { expect, it } from "vitest";
import {
  authorizeStandardEventDeckChange,
  createStandardEvent,
  createStandardEventMatch,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import { deck, alternateChampion, Match } from "./match-test-helpers.ts";
import type { StandardEvent } from "./index.ts";

const pairing = { seed: 43, bestOf: 3 } as const;
function alternate() {
  const first = deck();
  return {
    ...first,
    champion: alternateChampion,
    sideboard: [first.champion, ...first.sideboard!.slice(1)],
  };
}

for (const level of ["competitive", "professional", "casual"] as const) {
  it(`${level} with required registration blocks round one until every entrant submits`, () => {
    let event = createStandardEvent(["A", "B", "C"], level, {
      headJudgeRequiresRegistration: level === "casual",
    });
    event = selectStandardEventDeck(event, "A", deck(), true);
    event = selectStandardEventDeck(event, "B", alternate(), true);
    event = selectStandardEventDeck(event, "C", deck());
    expect(() => createStandardEventMatch(event, ["A", "B"], pairing)).toThrow("Start the event");
    expect(() => startStandardEvent(event)).toThrow("Missing deck registration for C");
    event = startStandardEvent(selectStandardEventDeck(event, "C", alternate(), true));
    expect(createStandardEventMatch(event, ["A", "C"], pairing).registered.p2.champion).toBe(
      alternateChampion,
    );
    expect(() => authorizeStandardEventDeckChange(event, "A", alternate())).toThrow(
      "optional registration",
    );
    expect(() => selectStandardEventDeck(event, "A", alternate(), true)).toThrow("round one");
  });
}

it("casual entrants keep their own starting decks across opponents unless the organizer authorizes a change", () => {
  let event = createStandardEvent(["A", "B", "C"], "casual");
  for (const id of ["A", "B", "C"]) event = selectStandardEventDeck(event, id, deck());
  event = startStandardEvent(event);
  const first = createStandardEventMatch(event, ["A", "B"], pairing);
  expect(first.wins).toEqual({ p1: 0, p2: 0 });
  expect(first.results).toEqual([]);
  expect(() => selectStandardEventDeck(event, "A", alternate())).toThrow("round one");
  const match = new Match();
  match.state = first;
  match.start();
  match.win("p1");
  const exchange = alternate();
  match.act("p1", {
    type: "sideboard",
    champion: exchange.champion,
    main: exchange.main,
    sideboard: exchange.sideboard,
  });
  expect(match.state.decks.p1.champion).toBe(alternateChampion);
  const second = createStandardEventMatch(event, ["C", "A"], pairing);
  expect(second.registered.p2).toEqual(first.registered.p1);
  const approved = authorizeStandardEventDeckChange(event, "A", alternate());
  const restored: StandardEvent = JSON.parse(JSON.stringify(approved));
  const third = createStandardEventMatch(restored, ["A", "C"], pairing);
  expect(third.registered.p1).toEqual(alternate());
  expect(third.registered.p2).toEqual(deck());
  expect(first.registered.p1).toEqual(deck());
  expect(createStandardEventMatch(event, ["A", "C"], pairing).registered.p1).toEqual(deck());
});

it("submission freezes Neeko's selected legends even in a casual event and through later pairings", () => {
  const choices = ["ogn-263-298", "ogn-265-298", "ogn-267-298"];
  const initial = deck();
  const submitted = {
    ...initial,
    main: ["rad-167-167", ...initial.main.slice(1)],
    additionalLegends: choices,
  };
  let event = createStandardEvent(["A", "B"], "casual");
  event = selectStandardEventDeck(event, "A", submitted, true);
  choices.pop();
  expect(() => selectStandardEventDeck(event, "A", submitted, true)).toThrow("submitted decklist");
  event = startStandardEvent(selectStandardEventDeck(event, "B", deck()));
  expect(() => authorizeStandardEventDeckChange(event, "A", submitted)).toThrow(
    "submitted decklist",
  );
  const second = createStandardEventMatch(event, ["B", "A"], pairing);
  expect(second.registered.p2.additionalLegends).toEqual([
    "ogn-263-298",
    "ogn-265-298",
    "ogn-267-298",
  ]);
});

it("optional registration still requires a legal playable deck and organizer changes respect the same limits", () => {
  let event = createStandardEvent(["A", "B"], "casual");
  const illegal = { ...deck(), runes: [] };
  expect(() => selectStandardEventDeck(event, "A", illegal)).toThrow("12 runes");
  event = selectStandardEventDeck(event, "B", deck());
  expect(() => startStandardEvent(event)).toThrow("Missing playable deck for A");
  event = startStandardEvent(selectStandardEventDeck(event, "A", deck()));
  expect(() => authorizeStandardEventDeckChange(event, "A", illegal)).toThrow("12 runes");
  expect(createStandardEventMatch(event, ["B", "A"], pairing).registered.p2).toEqual(deck());
});
