import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Decisive Strike, Garen", () => {
  it("gives friendly units two Might until the turn ends", () => {
    const spell = "ogs-024-024",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board"),
      before = might(game.state, game.state.cards[own]),
      other = might(game.state, game.state.cards[enemy]);
    play(game, spell);
    settle(game);
    expect(might(game.state, game.state.cards[own])).toBe(before + 2);
    expect(might(game.state, game.state.cards[enemy])).toBe(other);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[own])).toBe(before);
  });
});
