import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Grand Strategem", () => {
  it("gives friendly units five Might for the turn", () => {
    const card = "ogn-233-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [...resources(), { cardId: unit }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    const own = game.ids("p1", unit, "board"),
      enemy = game.id("p2", unit),
      before = own.map((id) => might(game.state, game.state.cards[id])),
      enemyBefore = might(game.state, game.state.cards[enemy]);
    play(game, card);
    settle(game);
    expect(own.map((id) => might(game.state, game.state.cards[id]))).toEqual(
      before.map((value) => value + 5),
    );
    expect(might(game.state, game.state.cards[enemy])).toBe(enemyBefore);
    game.playerOne.endTurn();
    expect(own.map((id) => might(game.state, game.state.cards[id]))).toEqual(before);
  });
});
