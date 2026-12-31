import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runes, resources, settle, gold } from "../testing/gold-tokens.ts";

describe("Hidden Wages", () => {
  it("Hidden Wages of Pain and Black Market Broker create Gold directly at base, not at the Hidden battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-070-221"],
          board: [
            ...resources(),
            { cardId: "sfd-121-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const spell = game.id("p1", "sfd-070-221"),
      enemy = game.id("p2", "ogn-088-298");
    game.power("p1", runes.fury);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    game.playerOne.play(spell, { targets: [[enemy]] });
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(3);
    const tokens = gold(game, 2);
    for (const token of tokens) {
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "played", card: token, location: "p1:base" }),
      );
      expect(game.state.events.some((e) => e.type === "recalled" && e.card === token)).toBe(false);
    }
  });
});
