import { expect, it } from "vitest";
import { Match, deck, config } from "./match-test-helpers.ts";
import {
  adjudicateMatch,
  createStandardEvent,
  createStandardEventMatch,
  createMatch,
  inspectStandardEventDecks,
  projectMatch,
  selectRandomDeckChecks,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import type { PresentedDeck, MatchAdjudication, PlayerId } from "./index.ts";

function inspect(
  observed: PresentedDeck,
  player: PlayerId = "p1",
): Extract<MatchAdjudication, { type: "checkPresentedDeck" }> {
  return {
    type: "checkPresentedDeck",
    decks: [{ player, observed }],
    shuffledAndPresented: true,
    durationMs: 45000,
  };
}
it("samples at least a tenth of a registered field without selecting a deck twice", () => {
  const entrants = Array.from({ length: 21 }, (_, i) => String(i));
  let event = createStandardEvent(entrants, "competitive");
  for (const id of entrants) event = selectStandardEventDeck(event, id, deck(), true);
  event = startStandardEvent(event);
  const selected = selectRandomDeckChecks(event, 89);
  expect(selected).toHaveLength(3);
  expect(new Set(selected).size).toBe(3);
  expect(selected.every((id) => entrants.includes(id))).toBe(true);
  expect(selectRandomDeckChecks(event, 89)).toEqual(selected);
  expect(selectRandomDeckChecks(event, 90)).not.toEqual(selected);
});
it("checks every presented deck element before opening hands and credits one shared inspection", () => {
  const m = new Match();
  m.select();
  const observed = deck();
  const check = inspect({
    ...observed,
    legend: [observed.legend, observed.legend],
    champion: undefined,
    main: observed.main.slice(1),
    runes: observed.runes.slice(1),
    battlefields: [],
    sideboard: [],
    additionalLegends: [observed.legend],
  });
  check.decks.push({ player: "p2", observed: { ...observed, main: [...observed.main].reverse() } });
  expect(adjudicateMatch(m.state, { ...check, shuffledAndPresented: false }).ok).toBe(false);
  const result = adjudicateMatch(m.state, check);
  expect(result.state.deckChecks).toEqual([
    {
      durationMs: 45000,
      decks: [
        {
          player: "p1",
          mismatches: [
            "legend",
            "champion",
            "main",
            "runes",
            "battlefields",
            "sideboard",
            "additionalLegends",
          ],
        },
        { player: "p2", mismatches: [] },
      ],
    },
  ]);
  m.state = result.state;
  expect(adjudicateMatch(m.state, check).ok).toBe(false);
  expect(projectMatch(m.state, "p2").timeExtensionMs).toBe(45000);
  m.begin();
  expect(
    adjudicateMatch(m.state, { type: "roundTime", mode: "swiss", elapsedAfterRoundMs: 44999 }).ok,
  ).toBe(false);
  expect(
    adjudicateMatch(m.state, { type: "roundTime", mode: "swiss", elapsedAfterRoundMs: 45000 }).ok,
  ).toBe(true);
});
it("preserves both mulligan hands during a late check and closes the window on the first game action", () => {
  const m = new Match();
  m.start();
  const command = inspect(deck());
  expect(adjudicateMatch(m.state, command).ok).toBe(false);
  for (const player of ["p1", "p2"] as const) {
    m.act(player, {
      type: "gameAction",
      action: { type: "mulligan", cards: [m.state.game!.players[player].hand[0]] },
    });
    if (player === "p1") expect(adjudicateMatch(m.state, command).ok).toBe(false);
  }
  const before = structuredClone(m.state.game);
  const result = adjudicateMatch(m.state, command);
  expect(result.ok).toBe(true);
  expect(result.state.game).toEqual(before);
  m.state = result.state;
  m.act("p1", { type: "gameAction", action: { type: "endTurn" } });
  expect(adjudicateMatch(m.state, inspect(deck(), "p2")).ok).toBe(false);
});

it("credits selected entrants only after a successful inspection in their event pairing", () => {
  const entrants = Array.from({ length: 11 }, (_, i) => String(i));
  let event = createStandardEvent(entrants, "professional");
  for (const id of entrants) event = selectStandardEventDeck(event, id, deck(), true);
  event = startStandardEvent(event, 31);
  const [first, second] = event.deckCheckPlan!.selected;
  const other = entrants.find((id) => !event.deckCheckPlan!.selected.includes(id))!;
  const pairing = (seats: [string, string]) => {
    const m = new Match();
    m.state = createStandardEventMatch(event, seats, {
      seed: 11,
      bestOf: 3,
      designatedPlayer: "p1",
    });
    return m;
  };
  const m = pairing([other, first]);
  expect(() => inspectStandardEventDecks(event, m.state, inspect(deck(), "p2"))).toThrow();
  expect(event.deckCheckPlan!.completed).toEqual([]);
  m.select();
  const foreign = startStandardEvent({ ...event, phase: "registration" }, 31);
  expect(() => inspectStandardEventDecks(foreign, m.state, inspect(deck()))).toThrow(
    "event pairing",
  );
  const onlyOther = inspectStandardEventDecks(event, m.state, inspect(deck()));
  expect(onlyOther.event.deckCheckPlan!.completed).toEqual([]);
  event = inspectStandardEventDecks(onlyOther.event, onlyOther.match, inspect(deck(), "p2")).event;
  expect(event.deckCheckPlan!.completed).toEqual([first]);
  const later = pairing([second, other]);
  later.select();
  event = inspectStandardEventDecks(event, later.state, inspect(deck())).event;
  expect(event.deckCheckPlan!.completed).toEqual(event.deckCheckPlan!.selected);
});

it("inspects a best-of-one deck after sideboarding and before either opening hand is drawn", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), bestOf: 1, bestOfOneSideboarding: true });
  expect(adjudicateMatch(m.state, inspect(deck())).ok).toBe(false);
  m.act("p1", { type: "chooseFirstPlayer", player: "p2" });
  const list = deck();
  const exchange = {
    champion: list.sideboard![0],
    main: list.main,
    sideboard: [list.champion, ...list.sideboard!.slice(1)],
  };
  m.act("p1", { type: "sideboard", ...exchange });
  const check = adjudicateMatch(m.state, inspect({ ...list, ...exchange }));
  expect(check.state.deckChecks?.[0].decks[0].mismatches).toEqual([]);
  m.state = check.state;
  m.reject("p1", { type: "sideboard", ...exchange }, "already been presented");
  m.act("p1", { type: "confirmPreparation" });
  expect(m.state.game).toBeUndefined();
  m.act("p2", { type: "confirmPreparation" });
  expect(m.state.game?.players.p1.hand).toHaveLength(4);
});

it("allows a pre-draw inspection of the registered best-of-one deck without the altered opening", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), bestOf: 1 });
  const check = adjudicateMatch(m.state, inspect(deck()));
  expect(check.ok).toBe(true);
  m.state = check.state;
  expect(m.state.deckChecks?.[0].decks).toEqual([{ player: "p1", mismatches: [] }]);
  m.begin();
  expect(m.state.game!.players.p1.hand).toHaveLength(4);
});
