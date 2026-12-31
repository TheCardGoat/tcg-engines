import { describe, expect, it } from "vitest";

import {
  crossed,
  unit,
  big,
  retreat,
  portal,
  runes,
  setup,
  settle,
  start,
  cast,
  repeat,
} from "../testing/unleashed-stun-return.ts";

describe("Star-Crossed", () => {
  it("returns both units to their owners' hands, including a foreign-controlled unit", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: unit }] },
      { board: [{ cardId: big, owner: "p1" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    cast(game, crossed, [[own], [enemy]]);
    expect(game.state.players.p1.hand).toEqual(expect.arrayContaining([own, enemy]));
    expect(game.state.players.p2.hand).not.toContain(enemy);
  });
  it("requires both a friendly and an enemy target", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    game.energy("p1", 3);
    game.power("p1", runes.chaos, 1);
    const spell = game.id("p1", crossed, "hand"),
      own = game.id("p1", unit, "board");
    for (const targets of [[[own]], [[own], []], [[own], [own]]])
      game.playerOne.expectFailure({ type: "play", card: spell, targets });
  });
  it("still returns the remaining legal target when the friendly unit leaves first", () => {
    const game = setup(
      { hand: [crossed, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game, crossed, [[own], [enemy]]);
    cast(game, retreat, [[own]]);
    expect(game.state.cards[enemy].zone).toBe("hand");
  });
  it("Repeat offsets both target groups independently", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: portal }, { cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: big }, { cardId: big }] },
    );
    repeat(game);
    game.energy("p1", 6);
    game.power("p1", runes.chaos, 2);
    const own = game.ids("p1", unit, "board"),
      enemy = game.ids("p2", big, "board");
    game.playerOne.play(game.id("p1", crossed, "hand"), {
      repeat: [0],
      targets: [[own[0]], [enemy[0]], [own[1]], [enemy[1]]],
    });
    settle(game);
    expect([...own, ...enemy].every((id) => game.state.cards[id].zone === "hand")).toBe(true);
  });
});
