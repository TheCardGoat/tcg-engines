import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/turn-history.ts";

describe("Raging Soul", () => {
  it("can move between battlefields and gains Assault after a discard", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-003-298", "ogn-219-298"],
          board: [...resources(), { cardId: "ogn-019-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const soul = game.id("p1", "ogn-019-298");
    game.playerOne.expectFailure({ type: "move", cards: [soul], destination: "battlefield:1" });
    play(game, "ogn-003-298");
    settle(game);
    game.playerOne.chooseCards([game.id("p1", "ogn-219-298", "hand")]);
    game.playerOne.move([soul], "battlefield:1");
    settle(game);
    expect(game.state.cards[soul].location).toBe("battlefield:1");
    expect(might(game.state, game.state.cards[soul])).toBe(5);
  });
  it("Raging Soul sees an earlier discard when it enters, and the history expires for both players next turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-003-298", "ogn-219-298", "ogn-019-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-019-298" }] },
      },
      fields,
    );
    play(game, "ogn-003-298");
    settle(game);
    game.playerOne.chooseCards([game.id("p1", "ogn-219-298", "hand")]);
    play(game, "ogn-019-298");
    const soul = game.id("p1", "ogn-019-298");
    expect(keyword(game.state, game.state.cards[soul], "assault")).toBe(1);
    expect(keyword(game.state, game.state.cards[soul], "ganking")).toBe(1);
    expect(keyword(game.state, game.state.cards[game.id("p2", "ogn-019-298")], "ganking")).toBe(0);
    expect(game.state.players.p1.discardedThisTurn).toBe(1);
    game.playerOne.endTurn();
    expect(keyword(game.state, game.state.cards[soul], "ganking")).toBe(0);
    expect(game.state.players.p1.discardedThisTurn).toBe(0);
  });
});
