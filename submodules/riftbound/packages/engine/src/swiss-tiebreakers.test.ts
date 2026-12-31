import { describe, expect, it } from "vitest";
import {
  breakSwissStandingsTie,
  createStandardEvent,
  createStandardEventMatch,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import type { SwissRecord } from "./index.ts";
import { deck } from "./match-test-helpers.ts";

function record(
  player: string,
  matchWins: number,
  matchesPlayed: number,
  gameWins: number,
  gamesPlayed: number,
  opponents: string[] = [],
  matchDraws = 0,
): SwissRecord {
  return { player, matchWins, matchesPlayed, gameWins, gamesPlayed, opponents, matchDraws };
}

describe("Swiss standings for equal match records", () => {
  it("uses the mean of individual opponent match percentages before the player's own game percentage", () => {
    const rows = [
      record("A", 1, 2, 2, 5, ["short", "long"]),
      record("B", 1, 2, 4, 6, ["middle", "other"]),
      record("short", 1, 1, 2, 2),
      record("long", 0, 5, 0, 10),
      record("middle", 2, 5, 6, 12),
      record("other", 2, 5, 7, 13),
    ];
    expect(breakSwissStandingsTie(rows, ["B", "A"], 1)).toEqual(["A", "B"]);
  });
  it("counts drawn matches in the denominator and preserves an opponent's zero win percentage", () => {
    const rows = [
      record("A", 1, 2, 3, 5, ["lost", "strong"]),
      record("B", 1, 2, 3, 5, ["draws", "solid"]),
      record("lost", 0, 5, 0, 10, [], 5),
      record("strong", 7, 10, 14, 26),
      record("draws", 2, 5, 5, 12, [], 3),
      record("solid", 2, 5, 5, 12),
    ];
    expect(breakSwissStandingsTie(rows, ["A", "B"], 8192)).toEqual(["B", "A"]);
  });

  it("uses own game wins per game played before opponent game percentage", () => {
    const rows = [
      record("A", 1, 2, 3, 5, ["X", "Y"]),
      record("B", 1, 2, 3, 6, ["Z", "W"]),
      record("X", 1, 2, 2, 5),
      record("Y", 1, 2, 2, 5),
      record("Z", 1, 2, 3, 5),
      record("W", 1, 2, 3, 5),
    ];
    expect(breakSwissStandingsTie(rows, ["B", "A"], 1)).toEqual(["A", "B"]);
  });
  it("uses opponent game percentages after equal match and own game percentages to seed a playoff", () => {
    const rows = [
      record("A", 1, 2, 3, 6, ["X", "Y"]),
      record("B", 1, 2, 2, 4, ["Z", "W"]),
      record("X", 1, 2, 4, 6),
      record("Y", 1, 2, 2, 4),
      record("Z", 1, 2, 2, 5),
      record("W", 1, 2, 2, 5),
    ];
    const order = breakSwissStandingsTie(rows, ["B", "A"], 8192);
    expect(order).toEqual(["A", "B"]);
    let event = createStandardEvent(["A", "B"], "competitive");
    for (const player of order) event = selectStandardEventDeck(event, player, deck(), true);
    const match = createStandardEventMatch(startStandardEvent(event), ["B", "A"], {
      seed: 1,
      bestOf: 3,
      highOplPlayoffRanks: { p1: order.indexOf("B") + 1, p2: order.indexOf("A") + 1 },
    });
    expect(match.chooser).toBe("p2");
  });
  it("draws lots only for exact ties and replays the order independently of input order", () => {
    const rows = [
      record("A", 1, 2, 2, 4, ["X", "Y"]),
      record("B", 1, 2, 3, 6, ["Y", "X"]),
      record("C", 1, 2, 2, 6, ["X", "Y"]),
      record("X", 1, 3, 2, 6),
      record("Y", 2, 3, 4, 6),
    ];
    const rankings = [1, 8192].map((seed) => {
      const order = breakSwissStandingsTie(rows, ["B", "C", "A"], seed);
      expect(breakSwissStandingsTie([...rows].reverse(), ["C", "A", "B"], seed)).toEqual(order);
      return order;
    });
    expect(rankings).toEqual([
      ["B", "A", "C"],
      ["A", "B", "C"],
    ]);
  });
  it("rejects unequal records and missing opponent results before ranking players", () => {
    const a = record("A", 0, 1, 1, 2, ["B"], 1),
      b = record("B", 0, 1, 1, 2, ["A"], 1);
    expect(() => breakSwissStandingsTie([a, { ...b, matchDraws: 0 }], ["A", "B"], 1)).toThrow(
      "equal match records",
    );
    expect(() =>
      breakSwissStandingsTie([a, { ...b, opponents: ["unknown"] }], ["A", "B"], 1),
    ).toThrow("Missing Swiss record");
    expect(() => breakSwissStandingsTie([a, b], ["A", "A"], 1)).toThrow("tie-break draw");
  });
});
