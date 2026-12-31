import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, runeBoard, testRunes } from "./index.ts";

describe("explicit rune fixtures", () => {
  it("keeps the established domain order and creates independent fixture objects", () => {
    const first = runeBoard(2);
    const second = runeBoard(2);
    expect(first.map((card) => card.cardId)).toEqual(
      Object.values(testRunes).flatMap((cardId) => [cardId, cardId]),
    );
    expect(first[0]).not.toBe(first[1]);
    first[0].ready = false;
    expect(first[1].ready).toBeUndefined();
    expect(second[0].ready).toBeUndefined();
    expect(Object.isFrozen(testRunes)).toBe(true);
  });

  it("arranges only the requested domains and does not generate resources", () => {
    const game = new RiftboundTestEngine({ p1: { board: runeBoard(2, ["body", "mind"]) } });
    expect(game.playerOne.state).toMatchObject({ energy: 0, power: {} });
    expect(game.ids("p1", testRunes.body, "board")).toHaveLength(2);
    expect(game.ids("p1", testRunes.mind, "board")).toHaveLength(2);
    expect(game.ids("p1", testRunes.fury, "board")).toHaveLength(0);

    game.playerOne.energy(1).power(testRunes.body, 1);

    expect(game.playerOne.state).toMatchObject({ energy: 1, power: { body: 1 } });
    expect(game.ids("p1", testRunes.body, "runeDeck")).toHaveLength(1);
  });

  it("supports empty resource fixtures", () => {
    expect(runeBoard(0)).toEqual([]);
    expect(runeBoard(3, [])).toEqual([]);
  });

  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid rune count %s",
    (count) => {
      expect(() => runeBoard(count)).toThrow("Rune count must be a nonnegative safe integer");
    },
  );

  it("rejects duplicate domains instead of silently doubling their runes", () => {
    expect(() => runeBoard(2, ["body", "body"])).toThrow("Rune domains must be unique");
  });
});
