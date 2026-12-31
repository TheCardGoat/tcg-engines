import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Blood Rush", () => {
  it("increases the chosen unit's Might while attacking", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-003-221"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "sfd-003-221");
    game.playerOne.play(game.id("p1", "sfd-003-221", "hand"), { targets: [[unit]] });
    settle(game);
    game.playerOne.move([unit], "battlefield:0");
    expect(might(game.state, game.state.cards[unit])).toBe(6);
  });
  it("Blood Rush's two Assault grants expire at turn end", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-003-221"], board: [...resources(), { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "sfd-003-221", true);
    game.playerOne.play(game.id("p1", "sfd-003-221"), { targets: [[unit], [unit]], repeat: [0] });
    settle(game);
    expect(keyword(game.state, game.state.cards[unit], "assault")).toBe(4);
    game.playerOne.endTurn();
    settle(game);
    expect(keyword(game.state, game.state.cards[unit], "assault")).toBe(0);
  });
});
