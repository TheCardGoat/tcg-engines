import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Punch First", () => {
  it("gives a chosen unit five Might for the turn", () => {
    const card = "sfd-097-221",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]);
    play(game, card, [[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before + 5);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
