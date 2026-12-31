import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
describe("Harpoon Squad", () => {
  it("gains two Might for the turn when moving from a battlefield", () => {
    const card = "sfd-137-221";
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: card, location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const unit = game.id("p1", card, "board"),
      before = might(game.state, game.state.cards[unit]);
    game.playerOne.move([unit], "p1:base");
    game.resolveChain();
    expect(might(game.state, game.state.cards[unit])).toBe(before + 2);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[unit])).toBe(before);
  });
});
