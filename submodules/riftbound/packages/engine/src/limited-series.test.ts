import { expect, it } from "vitest";
import {
  availableLimitedBattlefields,
  createLimitedSeries,
  restartLimitedSeriesGame,
  viewLimitedSideboards,
  applyLimitedSeriesAction,
  finishLimitedSeriesGame,
  registerLimitedDeck,
  selectLimitedBattlefield,
  startLimitedSeriesGame,
  viewLimitedBattlefields,
} from "./index.ts";
import type { LimitedDeck, LimitedSeries } from "./index.ts";

const field = "ogn-278-298",
  banned = "ogn-280-298",
  poro = "ogn-013-298";
function setup(format: "sealed" | "draft") {
  const main = Array<string>(format === "sealed" ? 25 : 20).fill(poro);
  const deck: LimitedDeck = {
    main,
    runes: Array<string>(12).fill("ogn-007-298"),
    domains: ["fury"],
    battlefields: [],
  };
  const registration = registerLimitedDeck(
    {
      format,
      bestOf: 3,
      cards: [field, field, banned, ...main, poro],
      bannedNames: ["Grove of the God-Willow"],
    },
    deck,
  );
  return { state: createLimitedSeries(registration, registration), deck };
}
function reveal(state: LimitedSeries, first: number | null, second: number | null) {
  return selectLimitedBattlefield(selectLimitedBattlefield(state, "p1", first), "p2", second);
}
for (const format of ["sealed", "draft"] as const) {
  it(`${format} reveals choices together and spends each physical battlefield independently across three games`, () => {
    const opening = setup(format);
    let state = opening.state;
    expect(availableLimitedBattlefields(state, "p1")).toEqual([0, 1, null]);
    expect(() => selectLimitedBattlefield(state, "p2", 2)).toThrow("Unavailable");
    expect(() => selectLimitedBattlefield(state, "p1", 0, opening.deck)).toThrow("Sideboarding");
    state = selectLimitedBattlefield(state, "p1", 0);
    expect(viewLimitedBattlefields(state, "p2")).toEqual({});
    expect(viewLimitedBattlefields(state, "p1")).toEqual({ p1: field });
    expect(() => selectLimitedBattlefield(state, "p1", 1)).toThrow("Unavailable");
    state = selectLimitedBattlefield(state, "p2", 1);
    expect(viewLimitedBattlefields(state, "p2")).toEqual({ p1: field, p2: field });
    state = finishLimitedSeriesGame(startLimitedSeriesGame(state), { type: "win", winner: "p2" });
    expect(availableLimitedBattlefields(state, "p1")).toEqual([1, null]);
    expect(availableLimitedBattlefields(state, "p2")).toEqual([0, null]);
    const larger = { ...opening.deck, main: [...opening.deck.main, poro] };
    state = selectLimitedBattlefield(state, "p2", 0, larger);
    state = selectLimitedBattlefield(state, "p1", 1);
    expect(state.seats.p2.current.deck.main).toEqual(larger.main);
    expect(state.seats.p2.current.deck.battlefields).toEqual([field]);
    expect(state.seats.p2.current.sideboard.filter((id) => id === field)).toHaveLength(1);
    state = finishLimitedSeriesGame(startLimitedSeriesGame(state), { type: "win", winner: "p1" });
    expect(availableLimitedBattlefields(state, "p1")).toEqual([null]);
    expect(availableLimitedBattlefields(state, "p2")).toEqual([null]);
    state = startLimitedSeriesGame(reveal(state, null, null));
    state = finishLimitedSeriesGame(state, { type: "win", winner: "p2" });
    expect(state).toMatchObject({ phase: "finished", wins: { p1: 1, p2: 2 }, games: 3 });
    expect(availableLimitedBattlefields(opening.state, "p1")).toEqual([0, 1, null]);
  });
}
it("a draw reuses the same copy and blank without another commitment or sideboard window", () => {
  let state = startLimitedSeriesGame(reveal(setup("draft").state, 1, null));
  for (let i = 0; i < 2; i++) {
    state = finishLimitedSeriesGame(state, { type: "draw" });
    expect(viewLimitedBattlefields(state, "p1")).toEqual({ p1: field, p2: null });
    expect(() => selectLimitedBattlefield(state, "p2", 0)).toThrow("Unavailable");
    state = startLimitedSeriesGame(JSON.parse(JSON.stringify(state)));
  }
  state = finishLimitedSeriesGame(state, { type: "win", winner: "p1" });
  expect(state.seats.p1.used).toEqual([1]);
  expect(state.seats.p2.current.deck.battlefields).toEqual([null]);
  expect(state.seats.p2.current.sideboard.filter((id) => id === field)).toHaveLength(2);
  expect(state.seats.p2.used).toEqual([]);
  expect(availableLimitedBattlefields(state, "p2")).toContain(null);
});
it.each([false, true])(
  "a skipped opening game consumes only revealed copies (revealed=%s)",
  (both) => {
    let state = selectLimitedBattlefield(setup("sealed").state, "p1", 0);
    if (both) state = selectLimitedBattlefield(state, "p2", 0);
    state = finishLimitedSeriesGame(state, { type: "gameLoss", loser: "p2" });
    expect(state.maySideboard).toBe(false);
    expect(state.wins).toEqual({ p1: 1, p2: 0 });
    for (const actor of ["p1", "p2"] as const) {
      expect(availableLimitedBattlefields(state, actor)).toEqual(both ? [1, null] : [0, 1, null]);
      expect(viewLimitedBattlefields(state, actor)).toEqual({});
    }
  },
);

for (const format of ["sealed", "draft"] as const) {
  it(`${format} restart keeps both sideboards, spent fields and the current deck while dealing a fresh hand`, () => {
    const opening = setup(format);
    let series = opening.state;
    expect(() => restartLimitedSeriesGame(series)).toThrow("No unresolved");
    const original = viewLimitedSideboards(series, "p2");
    expect(original.sideboard).toEqual(series.seats.p2.current.sideboard);
    original.sideboard.pop();
    expect(viewLimitedSideboards(series, "p1").opponentSideboardCount).toBe(
      original.sideboard.length + 1,
    );
    series = startLimitedSeriesGame(reveal(series, 0, 0), { seed: 8, firstPlayer: "p1" });
    series = finishLimitedSeriesGame(series, { type: "win", winner: "p1" });
    const expanded = { ...opening.deck, main: [...opening.deck.main, poro] };
    series = selectLimitedBattlefield(series, "p1", 1, expanded);
    series = selectLimitedBattlefield(series, "p2", null);
    series = startLimitedSeriesGame(series, { seed: 17, firstPlayer: "p2" });
    series = applyLimitedSeriesAction(series, "p2", { type: "mulligan", cards: [] });
    series = applyLimitedSeriesAction(series, "p1", { type: "mulligan", cards: [] });
    const before = viewLimitedSideboards(series, "p1");
    expect(before).toEqual({
      sideboard: series.seats.p1.current.sideboard,
      opponentSideboardCount: series.seats.p2.current.sideboard.length,
    });
    const restarted = restartLimitedSeriesGame(JSON.parse(JSON.stringify(series)));
    expect(restarted.seats).toEqual(series.seats);
    expect(restarted.games).toBe(1);
    expect(restarted.wins).toEqual({ p1: 1, p2: 0 });
    expect(restarted.game).toMatchObject({ phase: "mulligan", turn: 0, firstPlayer: "p2" });
    expect(restarted.game!.rng).not.toBe(series.game!.rng);
    expect(restarted.game!.players.p1.hand.length + restarted.game!.players.p1.deck.length).toBe(
      expanded.main.length,
    );
    expect(viewLimitedSideboards(restarted, "p1")).toEqual(before);
    expect(() => selectLimitedBattlefield(restarted, "p1", null, opening.deck)).toThrow();
  });
}
