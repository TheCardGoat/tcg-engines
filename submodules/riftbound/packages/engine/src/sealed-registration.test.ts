import { expect, it } from "vitest";
import {
  buildSealedDeck,
  changeCasualSealedDeck,
  confirmSealedObservation,
  createLimitedGame,
  startSealedSeries,
  availableLimitedBattlefields,
  selectLimitedBattlefield,
  startLimitedSeriesGame,
  finishLimitedSeriesGame,
  createSealedTable,
  openSealedBooster,
  recordOpposingSealedPool,
  reportSealedPackError,
  resolveSealedPackError,
  verifyOwnSealedPool,
  viewSealedTable,
  sealedOpeningPossessions,
} from "./index.ts";
import type { LimitedDeck, PlayerId, SealedTable } from "./index.ts";

const poro = "ogn-013-298",
  alt = "unl-220-219";
const packs = (id: string) => Array.from({ length: 6 }, () => Array<string>(5).fill(id));
const deck = (id: string): LimitedDeck => ({
  domains: ["fury"],
  main: Array<string>(25).fill(id),
  runes: Array<string>(12).fill("ogn-007-298"),
  battlefields: [null, null, null],
});
function openAll(state: SealedTable, owner: PlayerId) {
  for (let i = 0; i < 6; i++) state = openSealedBooster(state, owner);
  return state;
}

for (const level of ["casual", "competitive", "professional"] as const) {
  it(`${level} Sealed with required registration verifies both exchanged pools before deck construction`, () => {
    let state = createSealedTable(packs(poro), packs(alt), level, level === "casual");
    expect(viewSealedTable(state, "p2").opposingPacks).toEqual([]);
    expect(() => openSealedBooster(state, "p2")).toThrow();
    state = openAll(state, "p1");
    expect(viewSealedTable(state, "p2").opposingPacks).toEqual(packs(poro));
    state = confirmSealedObservation(state, "p2");
    state = openAll(state, "p2");
    state = confirmSealedObservation(state, "p1");
    state = recordOpposingSealedPool(state, "p1", packs(alt).flat());
    const inaccurate = packs(poro).flat();
    inaccurate[0] = alt;
    state = recordOpposingSealedPool(state, "p2", inaccurate);
    expect(viewSealedTable(state, "p1").returnedSheet).toEqual(inaccurate);
    state = verifyOwnSealedPool(state, "p2");
    state = verifyOwnSealedPool(state, "p1");
    expect(state.phase).toBe("recording");
    expect(() => buildSealedDeck(state, "p2", deck(alt), 1)).toThrow();
    expect(() => recordOpposingSealedPool(state, "p1", [])).toThrow();
    state = recordOpposingSealedPool(state, "p2", packs(poro).flat());
    state = verifyOwnSealedPool(JSON.parse(JSON.stringify(state)), "p1");
    expect(() => buildSealedDeck(state, "p1", deck(alt), 1)).toThrow("pool copy");
    state = buildSealedDeck(state, "p1", deck(poro), 1);
    expect(() => buildSealedDeck(state, "p1", deck(poro), 1)).toThrow();
    expect(viewSealedTable(state, "p2").registration).toBeUndefined();
    state = buildSealedDeck(state, "p2", deck(alt), 1);
    const first = state.seats.p1.registration,
      second = state.seats.p2.registration;
    if (!first || !second) throw new Error("Missing registered decks");
    expect(() => changeCasualSealedDeck(state, "p1", deck(poro))).toThrow();
    expect(first.sideboard).toEqual(Array(5).fill(poro));
    const game = createLimitedGame([first, second], 413, "p1");
    expect(game.players.p1.hand).toHaveLength(4);
    expect(game.players.p2.hand).toHaveLength(4);
  });
}
it("casual Sealed opens privately and builds from six boosters without a registration sheet", () => {
  expect(() => createSealedTable(packs(poro).slice(1), packs(alt), "casual")).toThrow(
    "six boosters",
  );
  let state = createSealedTable(packs(poro), packs(alt), "casual");
  state = openAll(state, "p2");
  expect(viewSealedTable(state, "p1").opposingPacks).toBeUndefined();
  state = openAll(state, "p1");
  expect(() => buildSealedDeck(state, "p1", deck(alt), 1)).toThrow("pool copy");
  const built = buildSealedDeck(state, "p1", deck(poro), 1);
  expect(viewSealedTable(built, "p1").returnedSheet).toBeUndefined();
  expect(built.seats.p1.registration?.deck.main).toEqual(deck(poro).main);
  const larger = { ...deck(poro), main: [...deck(poro).main, poro] };
  const changed = changeCasualSealedDeck(built, "p1", larger);
  expect(changed.seats.p1.registration?.sideboard).toHaveLength(4);
  expect(built.seats.p1.registration?.sideboard).toHaveLength(5);
  expect(() => changeCasualSealedDeck(changed, "p1", deck(alt))).toThrow("pool copy");
});
it("a Sealed booster inspection pauses opening and changes only the pack replaced by the judge", () => {
  let state = createSealedTable(packs(poro), packs(alt), "competitive");
  expect(() => reportSealedPackError(state, "p1", 0)).toThrow();
  state = openSealedBooster(state, "p1");
  const pending = reportSealedPackError(state, "p1", 0);
  expect(() => openSealedBooster(pending, "p1")).toThrow();
  expect(resolveSealedPackError(pending)).toEqual(state);
  const replaced = resolveSealedPackError(pending, [alt]);
  expect(replaced.seats.p1.packs).toEqual([[alt], ...packs(poro).slice(1)]);
  expect(state.seats.p1.packs).toEqual(packs(poro));
  expect(viewSealedTable(replaced, "p2").opposingPacks).toEqual([[alt]]);
});

it("Sealed pairs across tables using the registered deck, sideboard and fresh battlefield copies", () => {
  const field = "ogn-278-298";
  function registeredTable(firstCard: string, secondCard: string) {
    const firstPacks = packs(firstCard);
    firstPacks[0].push(field);
    let table = createSealedTable(firstPacks, packs(secondCard), "competitive");
    table = confirmSealedObservation(openAll(table, "p1"), "p2");
    table = confirmSealedObservation(openAll(table, "p2"), "p1");
    table = recordOpposingSealedPool(table, "p1", packs(secondCard).flat());
    table = recordOpposingSealedPool(table, "p2", firstPacks.flat());
    table = verifyOwnSealedPool(verifyOwnSealedPool(table, "p1"), "p2");
    table = buildSealedDeck(table, "p1", deck(firstCard), 3);
    return buildSealedDeck(table, "p2", deck(secondCard), 3);
  }
  const tables = [registeredTable(poro, alt), registeredTable(alt, poro)];
  const first = { table: 0, seat: "p1" } as const;
  const second = { table: 0, seat: "p2" } as const;
  const third = { table: 1, seat: "p1" } as const;
  const registered = viewSealedTable(tables[0], "p1").registration!;
  expect(() => startSealedSeries(tables, first, first)).toThrow("different");
  let match = startSealedSeries(tables, first, second);
  const setup = { seed: 17, firstPlayer: "p1" } as const;
  match = selectLimitedBattlefield(match, "p1", 5);
  match = startLimitedSeriesGame(selectLimitedBattlefield(match, "p2", null), setup);
  match = finishLimitedSeriesGame(match, { type: "win", winner: "p1" });
  expect(availableLimitedBattlefields(match, "p1")).toEqual([null]);
  const expanded = { ...deck(poro), main: Array<string>(29).fill(poro) };
  match = selectLimitedBattlefield(match, "p1", null, expanded);
  match = startLimitedSeriesGame(selectLimitedBattlefield(match, "p2", null), setup);
  expect(match.game!.players.p1.deck.length + match.game!.players.p1.hand.length).toBe(29);
  match = finishLimitedSeriesGame(match, { type: "win", winner: "p1" });
  expect(match.phase).toBe("finished");

  let next = startSealedSeries(JSON.parse(JSON.stringify(tables)), third, first);
  expect(next.seats.p2.current).toEqual(registered);
  expect(next.seats.p1.current.deck.main).toEqual(deck(alt).main);
  expect(availableLimitedBattlefields(next, "p2")).toEqual([5, null]);
  expect(() => selectLimitedBattlefield(next, "p2", 5, expanded)).toThrow("Sideboarding is closed");
  next = selectLimitedBattlefield(next, "p2", 5);
  const game = startLimitedSeriesGame(selectLimitedBattlefield(next, "p1", null), setup).game!;
  expect(game.players.p2.hand.length + game.players.p2.deck.length).toBe(25);
});

it("opposing pools change hands at observation and return together after Sealed registration", () => {
  let table = confirmSealedObservation(
    openAll(createSealedTable(packs(poro), packs(alt), "competitive"), "p1"),
    "p2",
  );
  table = openSealedBooster(table, "p2");
  expect(sealedOpeningPossessions(table, "p1")).toEqual({ cards: [], unopenedBoosters: 0 });
  expect(sealedOpeningPossessions(table, "p2")).toEqual({
    cards: [...packs(poro).flat(), ...packs(alt)[0]],
    unopenedBoosters: 5,
  });
  for (let i = 1; i < 6; i++) table = openSealedBooster(table, "p2");
  table = confirmSealedObservation(table, "p1");
  table = recordOpposingSealedPool(table, "p1", packs(alt).flat());
  const restored: SealedTable = JSON.parse(JSON.stringify(table));
  expect(sealedOpeningPossessions(restored, "p1").cards).toEqual(packs(alt).flat());
  expect(sealedOpeningPossessions(restored, "p2").cards).toEqual(packs(poro).flat());
  table = recordOpposingSealedPool(restored, "p2", packs(poro).flat());
  expect(sealedOpeningPossessions(table, "p1").cards).toEqual(packs(poro).flat());
  expect(sealedOpeningPossessions(table, "p2").cards).toEqual(packs(alt).flat());
});
it("a disputed registration sheet cannot determine physical ownership from its incorrect entries", () => {
  let table = confirmSealedObservation(
    openAll(createSealedTable(packs(poro), packs(alt), "professional"), "p1"),
    "p2",
  );
  table = confirmSealedObservation(openAll(table, "p2"), "p1");
  table = recordOpposingSealedPool(table, "p2", [alt]);
  table = recordOpposingSealedPool(table, "p1", packs(alt).flat());
  expect(sealedOpeningPossessions(table, "p1").cards).toEqual(packs(poro).flat());
  table = verifyOwnSealedPool(table, "p1");
  expect(() => sealedOpeningPossessions(table, "p2")).toThrow("scorekeeper");
  table = recordOpposingSealedPool(table, "p2", packs(poro).flat());
  expect(sealedOpeningPossessions(verifyOwnSealedPool(table, "p1"), "p1").cards).toEqual(
    packs(poro).flat(),
  );
});
