import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Sprite Burst", () => {
  it("plays two ready Sprites, which die at their controller's next Beginning", () => {
    const card = "unl-069-219",
      sprite = "unl-t07";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    play(game, card);
    settle(game);
    for (let i = 0; i < 2; i++) {
      game.playerOne.chooseLocation("p1:base");
      settle(game);
    }
    const tokens = game.ids("p1", sprite, "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.every((id) => game.state.cards[id].ready)).toBe(true);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(tokens.every((id) => game.state.cards[id].zone === "removed")).toBe(true);
  });
});
