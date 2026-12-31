import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Eminent Benefactor", () => {
  it("plays two exhausted Gold when holding", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "sfd-152-221", location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    const gold = game.ids("p1", "sfd-t03", "board");
    expect(gold).toHaveLength(2);
    for (const token of gold)
      expect(game.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
  });
});
