import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { resources, play } from "../testing/permissions.ts";

describe("Void Gate", () => {
  it("Void Gate adds damage only to units there, and bonus damage cannot increase a zero-damage instruction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-029-298", "ogn-008-298", "ogn-040-298"],
          board: [...resources(), { cardId: "ogs-001-024" }],
        },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      ["ogn-296-298", "ogn-297-298"],
    );
    const [first, second] = game.ids("p2", "ogn-088-298");
    play(game, "ogn-029-298", [[first], [second]]);
    game.resolveChain();
    expect(game.state.cards[first].damage).toBe(5);
    expect(game.state.cards[second].damage).toBe(4);
    play(game, "ogn-008-298", [[first]]);
    game.resolveChain();
    game.playerOne.chooseCards([game.id("p1", "ogn-040-298", "hand")]);
    expect(game.state.cards[first].damage).toBe(5);
  });
});
