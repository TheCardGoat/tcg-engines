import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Ahri, Alluring", () => {
  it("scores an extra point when holding", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-066-298", location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.players.p1.points).toBe(2);
  });
});
