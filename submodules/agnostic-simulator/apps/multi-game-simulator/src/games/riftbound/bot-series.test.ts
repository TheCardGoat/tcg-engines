import { expect, it } from "vitest";
import {
  availableMatchBattlefields,
  declareMatchGameDraw,
  replayGame,
  type MatchState,
} from "@tcg/riftbound-engine";
import { RIFTBOUND_DEMO_DECK, decideRiftboundBot, riftboundDecider } from "./practice";
import { resolvePracticeDecks, DEFAULT_PRACTICE_DECKS } from "./practice-decks";
import { advanceRecordedAutomatedMatch } from "./bot-match";
import {
  finishExpiredBotSideboarding,
  advanceBotSeries,
  chooseBotSeriesPreparation,
  createBotSeries,
  prepareBotSeries,
  recordBotSeriesGame,
} from "./bot-series";

function start(state: MatchState, starter: "p1" | "p2" = "p1") {
  let next = prepareBotSeries(state);
  if (next.phase === "sideboarding")
    next = chooseBotSeriesPreparation(next, { type: "confirmPreparation" });
  next = chooseBotSeriesPreparation(next, {
    type: "selectBattlefield",
    cardId: availableMatchBattlefields(next, "p1")[0]!,
  });
  if (!next.firstPlayer)
    next = chooseBotSeriesPreparation(next, { type: "chooseFirstPlayer", player: starter });
  return chooseBotSeriesPreparation(next, { type: "confirmPreparation" });
}
const create = () => createBotSeries(17, [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK]);
it("starts the default practice decks with unlimited card eligibility", () => {
  const decks = resolvePracticeDecks(DEFAULT_PRACTICE_DECKS);
  const series = start(createBotSeries(17, decks));
  expect(series.phase).toBe("playing");
  expect(series.registered.p1).toEqual(decks[0]);
  expect(series.game?.standardPolicy).toBeUndefined();
});

it("plays a three-game series, excludes both seats' used fields, and finishes at two wins", () => {
  let series = create();
  const used = { p1: new Set<string>(), p2: new Set<string>() };
  for (const loser of ["p1", "p2", "p1"] as const) {
    series = start(series);
    for (const player of ["p1", "p2"] as const) {
      expect(used[player].has(series.selected[player]!)).toBe(false);
      used[player].add(series.selected[player]!);
    }
    let recording = recordBotSeriesGame(series);
    // Human can concede at any decision. For a bot concession wait for its seat.
    while (loser === "p2" && riftboundDecider(recording.session.state) !== "p2") {
      const next = advanceRecordedAutomatedMatch(
        recording,
        "human",
        decideRiftboundBot(recording.session.state),
        recording.session.revision,
      );
      series = advanceBotSeries(series, recording, next);
      recording = next;
    }
    const next = advanceRecordedAutomatedMatch(
      recording,
      loser === "p1" ? "human" : "bot",
      { type: "concede" },
      recording.session.revision,
    );
    series = advanceBotSeries(series, recording, next);
    expect(() => advanceBotSeries(series, recording, next)).toThrow("series position changed");
    for (const player of ["p1", "p2"] as const)
      for (const field of availableMatchBattlefields(series, player))
        expect(used[player].has(field)).toBe(false);
  }
  expect(series).toMatchObject({ phase: "finished", winner: "p2", wins: { p1: 1, p2: 2 } });
  expect(series.results).toHaveLength(3);
  expect(() => chooseBotSeriesPreparation(series, { type: "confirmPreparation" })).toThrow(
    "finished",
  );
});

it("keeps the starter and both fields after a draw without awarding a win", () => {
  const playing = start(create(), "p2");
  const draw = declareMatchGameDraw(playing);
  if (!draw.ok) throw new Error(draw.error);
  expect(draw.state.wins).toEqual({ p1: 0, p2: 0 });
  expect(availableMatchBattlefields(draw.state, "p1")).toEqual([playing.selected.p1]);
  expect(availableMatchBattlefields(draw.state, "p2")).toEqual([playing.selected.p2]);
  const next = start(draw.state);
  expect(next.firstPlayer).toBe(playing.firstPlayer);
  expect(next.selected).toEqual(playing.selected);
  expect(next.game?.phase).toBe("mulligan");
});

it("records the selected starter and fresh opening and reproduces natural game victory", () => {
  let series = start(create(), "p2");
  let recording = recordBotSeriesGame(series);
  expect(recording.session.state.firstPlayer).toBe(series.firstPlayer);
  expect(recording.session.state.phase).toBe("mulligan");
  for (let i = 0; i < 1000 && series.phase === "playing"; i++) {
    const source = riftboundDecider(recording.session.state) === "p1" ? "human" : "bot";
    const next = advanceRecordedAutomatedMatch(
      recording,
      source,
      decideRiftboundBot(recording.session.state),
      recording.session.revision,
    );
    series = advanceBotSeries(series, recording, next);
    recording = next;
  }
  expect(series.results).toHaveLength(1);
  expect(series.results[0]!.winner).toBe(recording.session.state.winner);
  expect(replayGame(recording.session.config, recording.session.actions)).toEqual(
    recording.session.state,
  );
  const nextGame = start(series);
  const nextRecording = recordBotSeriesGame(nextGame);
  expect(nextRecording.session.revision).toBe(0);
  expect(nextRecording.session.actions).toEqual([]);
  expect(nextRecording.session.state.phase).toBe("mulligan");
});

it("expires sideboarding into the next automated game with the untouched base deck", () => {
  const first = start(create());
  const before = recordBotSeriesGame(first);
  const after = advanceRecordedAutomatedMatch(
    before,
    "human",
    { type: "concede" },
    before.session.revision,
  );
  const base = prepareBotSeries(advanceBotSeries(first, before, after));
  expect(base.phase).toBe("sideboarding");
  const saved = structuredClone(base.decks);
  const next = finishExpiredBotSideboarding(base);
  expect(next.phase).toBe("playing");
  expect(next.decks).toEqual(saved);
  expect(base.decks).toEqual(saved);
  expect(next.game?.phase).toBe("mulligan");
  expect(next.selected.p1).not.toBe(first.selected.p1);
  expect(recordBotSeriesGame(next).session.config.players).toEqual([saved.p1, saved.p2]);
});

it("keeps the optional initial sideboard exchange in a one-game practice series", () => {
  let series = createBotSeries(17, [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK], 1);
  if (!series.firstPlayer)
    series = chooseBotSeriesPreparation(series, { type: "chooseFirstPlayer", player: "p1" });
  expect(series.phase).toBe("sideboarding");
  expect(series.ready.p2).toBe(true);
  const fields = { ...series.selected };
  series = chooseBotSeriesPreparation(series, { type: "confirmPreparation" });
  expect(series.phase).toBe("playing");
  expect(series.selected).toEqual(fields);
  expect(series.game?.phase).toBe("mulligan");
});
