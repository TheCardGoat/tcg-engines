import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("Acceptable Losses", () => {
  it("Acceptable Losses starts with the turn player even when the other player casts it in a showdown", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-081-298" }] },
        p2: { hand: ["ogn-179-298"], board: [...resources(), { cardId: "ogn-120-298" }] },
      },
      fields,
    );
    const first = game.id("p1", "ogn-081-298"),
      second = game.id("p2", "ogn-120-298");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    play(game, "ogn-179-298", [], "p2");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [first],
    });
    game.playerOne.chooseCards([first]);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [second],
    });
    game.playerTwo.chooseCards([second]);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(game.state.cards[second].zone).toBe("trash");
  });
});
