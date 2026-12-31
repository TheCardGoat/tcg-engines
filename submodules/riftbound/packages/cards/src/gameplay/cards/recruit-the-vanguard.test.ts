import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Recruit the Vanguard", () => {
  it("plays four Recruit tokens at chosen legal locations", () => {
    const card = "ogs-015-024",
      recruit = "ogn-271-298";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    play(game, card);
    settle(game);
    for (let i = 0; i < 4; i++) {
      game.playerOne.chooseLocation("p1:base");
      settle(game);
    }
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(4);
    expect(tokens.every((id) => game.state.cards[id].location === "p1:base")).toBe(true);
  });
});
