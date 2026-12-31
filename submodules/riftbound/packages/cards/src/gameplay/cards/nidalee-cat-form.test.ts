import { expectAmbush } from "../testing/ambush.ts";
import { describe, expect, it } from "vitest";

import { nidalee, small, setup, fight } from "../testing/ambush.ts";

describe("Nidalee draws", () => {
  it("Nidalee draws once after surviving combat", () => {
    const game = setup(
      { board: [{ cardId: nidalee }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const hand = game.state.players.p1.hand.length;
    game.playerOne.move([game.id("p1", nidalee)], "battlefield:0");
    fight(game);
    expect(game.state.cards[game.id("p1", nidalee)].zone).toBe("board");
    expect(game.state.players.p1.hand).toHaveLength(hand + 1);
  });
  it("can be played as a reaction during a showdown", () => expectAmbush("unl-114-219"));
});
