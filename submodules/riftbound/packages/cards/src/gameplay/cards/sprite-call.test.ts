import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play } from "../testing/origins-effects.ts";

describe("Sprite Call", () => {
  it("Sprite Call from hand offers legal token locations and creates a ready Temporary Sprite", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-094-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    play(game, "ogn-094-298");
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base", "battlefield:0"],
    });
    game.playerOne.chooseLocation("battlefield:0");
    const sprite = game.id("p1", "ogn-274-298", "board");
    expect(game.state.cards[sprite]).toMatchObject({ ready: true, location: "battlefield:0" });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.cards[sprite].zone).toBe("board");
    game.resolveChain();
    expect(game.state.cards[sprite].zone).toBe("removed");
  });
  it("Sprite Call from Hidden forces the token into that battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-094-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-094-298", "hand");
    game.power("p1", runeIds.mind);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain(); // Hold draw from this fixture's battlefield.
    game.playerOne.play(card);
    game.resolveChain();
    expect(game.state.prompt).toBeUndefined();
    const sprite = game.id("p1", "ogn-274-298", "board");
    expect(game.state.cards[sprite]).toMatchObject({ ready: true, location: "battlefield:0" });
  });
});
