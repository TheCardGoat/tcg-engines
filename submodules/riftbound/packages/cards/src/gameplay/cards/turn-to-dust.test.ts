import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Turn to Dust", () => {
  it("gives a gear Temporary so it dies at its controller's next Beginning", () => {
    const card = "unl-070-219",
      gear = "ogn-040-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [...resources(), { cardId: gear }] } },
      fields,
    );
    const target = game.id("p1", gear, "board");
    play(game, card, [[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("board");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
  });
});
