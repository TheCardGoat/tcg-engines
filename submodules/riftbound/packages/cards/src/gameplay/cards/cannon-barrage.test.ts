import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/origins-effects.ts";

describe("Cannon Barrage", () => {
  it("Cannon Barrage damages all enemies in combat without affecting other units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-127-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-052-298", location: "battlefield:0" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-088-298");
    fund(game, "ogn-127-298");
    game.playerOne.move([attacker], "battlefield:0");
    game.playerOne.play(game.id("p1", "ogn-127-298", "hand"));
    game.resolveChain();
    expect(game.state.cards[defender].damage).toBe(2);
    expect(game.state.cards[attacker].damage).toBe(0);
    expect(game.state.cards[game.id("p2", "ogn-049-298")].damage).toBe(0);
  });
});
