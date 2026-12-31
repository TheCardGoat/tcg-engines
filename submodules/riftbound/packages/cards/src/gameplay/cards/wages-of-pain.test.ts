import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runes, resources, settle, fund, play, gold } from "../testing/gold-tokens.ts";

describe("Wages of Pain", () => {
  it("can be played from Hidden during the opponent's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-070-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { hand: ["ogn-058-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const card = game.id("p1", "sfd-070-221", "hand"),
      target = game.id("p1", "ogn-219-298");
    game.power("p1", runes.fury);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    fund(game, "ogn-058-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(card, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].damage).toBe(3);
    gold(game, 1);
  });
  it("Wages of Pain deals damage and plays exhausted Gold without consuming a next-unit readiness effect", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-129-298", "sfd-070-221", "ogn-219-298"],
          board: [...resources(), { cardId: "sfd-121-221" }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, "ogn-129-298");
    const enemy = game.id("p2", "ogn-088-298");
    play(game, "sfd-070-221", [[enemy]]);
    expect(game.state.cards[enemy].damage).toBe(3);
    gold(game, 1); // Broker ignores ordinary hand plays.
    expect(game.state.players.p1.enterReady).toBe(true);
    const unit = game.id("p1", "ogn-219-298", "hand");
    play(game, "ogn-219-298");
    expect(game.state.cards[unit].ready).toBe(true);
  });
});
