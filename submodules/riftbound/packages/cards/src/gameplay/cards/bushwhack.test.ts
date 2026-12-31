import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Bushwhack", () => {
  it("plays from Hidden, creates exhausted Gold, and makes later units enter ready", () => {
    const card = "sfd-004-221",
      rune = "ogn-007-298",
      unit = "ogn-219-298",
      gold = "sfd-t03";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card, unit],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const spell = game.id("p1", card, "hand");
    game.power("p1", rune);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.play(spell);
    settle(game);
    const token = game.id("p1", gold, "board");
    expect(game.state.cards[token].ready).toBe(false);
    const played = game.id("p1", unit, "hand");
    play(game, unit);
    settle(game);
    expect(game.state.cards[played]).toMatchObject({ zone: "board", ready: true });
  });
});
