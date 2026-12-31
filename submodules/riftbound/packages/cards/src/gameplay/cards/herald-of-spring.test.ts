import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Herald of Spring", () => {
  it("gains XP on play, conquer, and hold", () => {
    const card = "unl-034-219";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    play(game, card);
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.move([game.id("p1", card, "board")], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.players.p1.xp).toBe(3);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.xp).toBe(4);
  });
});
