import { expect, it } from "vitest";
import { limitedBlankBattlefieldId } from "@tcg/riftbound-cards/gameplay";
import {
  applyAction,
  applyLimitedSeriesAction,
  createLimitedGame,
  createLimitedSeries,
  deckIssues,
  projectGame,
  registerLimitedDeck,
  selectLimitedBattlefield,
  startLimitedSeriesGame,
  startLimitedSeriesRoundClock,
  startPreparedRoundClock,
  finishLimitedSeriesGame,
} from "./index.ts";
import type { Action, GameState, PlayerId } from "./index.ts";
import { deck as constructedDeck } from "./match-test-helpers.ts";
const legend = "ogn-251-298",
  champion = "ogn-030-298",
  poro = "ogn-013-298";
function reg(
  format: "sealed" | "draft",
  hasLegend: boolean,
  hasChampion: boolean,
  bestOf: 1 | 3 = 1,
) {
  const main = Array<string>(format === "sealed" ? 25 : 20).fill(poro);
  return registerLimitedDeck(
    { format, bestOf, cards: [...main, legend, champion] },
    {
      main,
      runes: Array<string>(12).fill("ogn-007-298"),
      domains: ["fury", "chaos"],
      battlefields: bestOf === 1 ? [null, null, null] : [],
      legend: hasLegend ? legend : undefined,
      champion: hasChampion ? champion : undefined,
    },
  );
}
function act(state: GameState, actor: PlayerId, action: Action) {
  const next = applyAction(state, actor, action);
  if (!next.ok) throw new Error(next.error);
  return next.state;
}
for (const format of ["draft", "sealed"] as const)
  for (const [hasLegend, hasChampion] of [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ] as const) {
    it(`${format} Legend=${hasLegend} Champion=${hasChampion} draws the correct first Beginning bonus for each seat`, () => {
      const one = reg(format, hasLegend, hasChampion),
        two = reg(format, true, true);
      for (const first of ["p1", "p2"] as const) {
        let state = createLimitedGame([one, two], 459, first);
        expect(state.players.p1.hand).toHaveLength(4);
        expect(state.players.p2.hand).toHaveLength(4);
        expect(state.battlefields.map((f) => f.cardId)).toEqual([
          limitedBlankBattlefieldId,
          limitedBlankBattlefieldId,
        ]);
        expect(
          Object.values(state.cards).filter((c) => c.owner === "p1" && c.zone === "legend"),
        ).toHaveLength(Number(hasLegend));
        expect(!!state.players.p1.chosenChampion).toBe(hasChampion);
        state = act(state, first, { type: "mulligan", cards: [state.players[first].hand[0]] });
        state = act(state, state.priority, { type: "mulligan", cards: [] });
        for (let turn = 1; turn <= 4; turn++) {
          // Loose Cannon starts a Beginning Phase chain before channeling.
          for (let pass = 0; state.chain.length && pass < 8; pass++) {
            state = act(state, state.priority, { type: "pass" });
          }
          expect(state.phase).toBe("main");
          const player = state.turnPlayer;
          const bonus =
            state.players[player].turns === 1 && player === "p1" && (!hasLegend || !hasChampion);
          const start = state.events.map((e) => e.type).lastIndexOf("turn");
          const events = state.events.slice(start + 1);
          const channel = events.findIndex((e) => e.type === "channel");
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(events.slice(0, channel).filter((e) => e.type === "draw")).toHaveLength(
            Number(bonus),
          );
          expect(events.slice(channel).filter((e) => e.type === "draw")).toHaveLength(1);
          expect(projectGame(state, player).players[player].handCount).toBe(
            4 +
              state.players[player].turns +
              Number(player === "p1" && (!hasLegend || !hasChampion)),
          );
          state = act(JSON.parse(JSON.stringify(state)), player, { type: "endTurn" });
        }
      }
    });
  }
it("a live Limited series records the reducer's winner and deals fresh opening hands in the next game", () => {
  const list = reg("draft", false, false, 3);
  let series = createLimitedSeries(list, list);
  for (let game = 0; game < 2; game++) {
    series = selectLimitedBattlefield(selectLimitedBattlefield(series, "p1", null), "p2", null);
    series = startLimitedSeriesGame(series, { seed: game + 1, firstPlayer: "p1" });
    expect(series.game?.players.p1.hand).toHaveLength(4);
    series = applyLimitedSeriesAction(series, "p1", { type: "mulligan", cards: [] });
    series = applyLimitedSeriesAction(series, "p2", { type: "mulligan", cards: [] });
    expect(series.game?.players.p1.hand).toHaveLength(6);
    series = applyLimitedSeriesAction(series, "p2", { type: "concede" });
    expect(series.wins.p1).toBe(game + 1);
    expect(series.game).toBeUndefined();
  }
  expect(series.phase).toBe("finished");
});
it("a textless Limited battlefield cannot be registered as a printed Constructed or pool card", () => {
  const constructed = constructedDeck();
  expect(
    deckIssues({
      ...constructed,
      battlefields: [limitedBlankBattlefieldId, ...constructed.battlefields.slice(1)],
    }),
  ).toContain("Blank battlefields are only available in Limited");
  const list = reg("draft", true, true);
  expect(() =>
    registerLimitedDeck(
      { ...list.pool, cards: [...list.pool.cards, limitedBlankBattlefieldId] },
      list.deck,
    ),
  ).toThrow("not physical pool cards");
});

it("a drafted unit conquers and holds a textless blank using normal duel actions", () => {
  const list = reg("draft", false, false);
  let state = createLimitedGame([list, list], 81, "p1");
  state = act(state, "p1", { type: "mulligan", cards: [] });
  state = act(state, "p2", { type: "mulligan", cards: [] });
  const unit = state.players.p1.hand[0];
  for (const rune of Object.values(state.cards).filter(
    (c) => c.owner === "p1" && c.zone === "board" && c.cardId === "ogn-007-298",
  )) {
    state = act(state, "p1", { type: "rune", card: rune.id, mode: "energy" });
  }
  state = act(state, "p1", { type: "play", card: unit });
  for (let pass = 0; state.chain.length && pass < 8; pass++)
    state = act(state, state.priority, { type: "pass" });
  expect(state.cards[unit].location).toBe("p1:base");
  state = act(state, "p1", { type: "endTurn" });
  state = act(state, "p2", { type: "endTurn" });
  state = act(state, "p1", { type: "move", cards: [unit], destination: "battlefield:0" });
  for (let pass = 0; state.showdown && pass < 8; pass++)
    state = act(state, state.priority, { type: "pass" });
  expect(state.battlefields[0].controller).toBe("p1");
  expect(state.players.p1.points).toBe(1);
  state = act(state, "p1", { type: "endTurn" });
  state = act(state, "p2", { type: "endTurn" });
  expect(state.players.p1.points).toBe(2);
});

for (const format of ["draft", "sealed"] as const) {
  it(`${format} early seating defers the Limited Beginning bonus and both opening rune channels until the correct turns`, () => {
    const list = reg(format, false, false, 3);
    let series = createLimitedSeries(list, list, { awaitingRoundStart: true });
    series = selectLimitedBattlefield(selectLimitedBattlefield(series, "p1", null), "p2", null);
    series = startLimitedSeriesGame(series, { seed: 83, firstPlayer: "p2" });
    for (const seat of ["p2", "p1"] as const)
      series = applyLimitedSeriesAction(series, seat, { type: "mulligan", cards: [] });
    expect(series.game?.turn).toBe(0);
    for (const seat of ["p1", "p2"] as const) {
      expect(series.game?.players[seat].hand).toHaveLength(4);
      expect(series.game?.players[seat].runeDeck).toHaveLength(12);
    }
    expect(() => applyLimitedSeriesAction(series, "p2", { type: "endTurn" })).toThrow(
      "round clock",
    );
    series = startLimitedSeriesRoundClock(JSON.parse(JSON.stringify(series)));
    expect(series.game?.turnPlayer).toBe("p2");
    expect(series.game?.players.p2.hand).toHaveLength(6);
    expect(series.game?.players.p2.runeDeck).toHaveLength(10);
    expect(() => startLimitedSeriesRoundClock(series)).toThrow("No pending");
    series = applyLimitedSeriesAction(series, "p2", { type: "endTurn" });
    expect(series.game?.players.p1.hand).toHaveLength(6);
    expect(series.game?.players.p1.runeDeck).toHaveLength(9);
    series = finishLimitedSeriesGame(series, { type: "draw" });
    expect(() => startLimitedSeriesGame(series, { seed: 84, firstPlayer: "p1" })).toThrow(
      "previous starter",
    );
    series = startLimitedSeriesGame(series, { seed: 84, firstPlayer: "p2" });
    for (const seat of ["p2", "p1"] as const)
      series = applyLimitedSeriesAction(series, seat, { type: "mulligan", cards: [] });
    expect(series.game).toMatchObject({ turn: 1, turnPlayer: "p2", phase: "main" });
  });
}
it("a best-of-one Limited clock announcement between mulligans preserves the second seat's hand choice", () => {
  const list = reg("sealed", false, false);
  let game = createLimitedGame([list, list], 99, "p1", { awaitingRoundStart: true });
  game = act(game, "p1", { type: "mulligan", cards: [] });
  const returned = game.players.p2.hand[0];
  const started = startPreparedRoundClock(game);
  if (!started.ok) throw Error(started.error);
  expect(started.state.turn).toBe(0);
  game = act(started.state, "p2", { type: "mulligan", cards: [returned] });
  expect(game.players.p2.hand).not.toContain(returned);
  expect(game.turn).toBe(1);
  expect(game.players.p1.hand).toHaveLength(6);
  expect(startPreparedRoundClock(game).ok).toBe(false);
});
