import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, equip, strength } from "../testing/equipment-keywords.ts";

describe("Brutalizer", () => {
  it("Brutalizer's extra Might follows the unit through movement but expires when the turn ends", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: "sfd-042-221" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-042-221");
    equip(game, gear, unit);
    expect(strength(game, unit)).toBe(7);
    game.playerOne.move([unit], "battlefield:0");
    expect(strength(game, unit)).toBe(7);
    game.pass();
    game.pass();
    game.playerOne.endTurn();
    game.resolveChain();
    expect(strength(game, unit)).toBe(5);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
  });
  it("Brutalizer receives a fresh attachment turn after its old unit returns and it equips another", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            { cardId: "sfd-042-221" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p1", "ogn-044-298"),
      gear = game.id("p1", "sfd-042-221");
    equip(game, gear, first);
    game.playerOne.endTurn();
    game.resolveChain();
    expect(strength(game, first)).toBe(5);
    game.playerTwo.endTurn();
    game.resolveChain();
    play(game, "ogn-104-298", [[first]]);
    equip(game, gear, second);
    expect(strength(game, first)).toBe(4);
    expect(strength(game, second)).toBe(5);
    expect(game.state.cards[gear].attachedTo?.turn).toBe(game.state.turn);
  });
});
