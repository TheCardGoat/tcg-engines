import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";

import { fields, plate, resources, settle, equip } from "../testing/mech-tags.ts";

describe("Mechanized Menace", () => {
  it("Mechanized Menace grants Shield only to friendly Mechs and only increases combat Might while defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-240-221",
          board: [
            ...resources(),
            { cardId: plate },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-096-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-096-298");
    equip(game, game.id("p1", plate), unit);
    const strength = might(game.state, game.state.cards[unit]);
    expect(keyword(game.state, game.state.cards[unit], "shield")).toBe(1);
    expect(keyword(game.state, game.state.cards[other], "shield")).toBe(0);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([game.id("p2", "ogn-088-298")], "battlefield:0");
    expect(might(game.state, game.state.cards[unit])).toBe(strength + 1);
  });
});
