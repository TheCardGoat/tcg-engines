import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Wuju Apprentice", () => {
  it.each([5, 6])("draws on play only at Level 6: %i XP", (xp) => {
    const game = new RiftboundTestEngine(
      { p1: { xp, hand: ["unl-040-219"], board: resources() } },
      fields,
    );
    play(game, "unl-040-219");
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(xp === 6 ? 1 : 0);
  });
  it("gains XP for conquering and holding", () => {
    const card = "unl-040-219";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: card }] } }, fields);
    game.playerOne.move([game.id("p1", card, "board")], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
  });
});
