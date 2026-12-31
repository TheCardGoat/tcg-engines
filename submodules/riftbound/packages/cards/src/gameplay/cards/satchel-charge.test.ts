import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, fund, settle } from "../testing/triggers.ts";
describe("Satchel Charge", () => {
  it("moves a friendly unit, then plays a Bomb at a chosen battlefield", () => {
    const card = "rad-096-167",
      unit = "ogn-219-298",
      bomb = "token:bomb";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board");
    fund(game, card);
    game.playerOne.play(game.id("p1", card), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    game.playerOne.chooseLocation("battlefield:1");
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
    const token = game.id("p1", bomb, "board");
    expect(game.state.cards[token]).toMatchObject({ location: "battlefield:1", ready: true });
  });
});
