import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, settle, strength } from "../testing/conditional-units.ts";

describe("Nine-Tailed Fox", () => {
  it("Nine-Tailed Fox weakens every enemy attacker at its controller's battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-271-298" }] },
        p2: {
          legend: "ogn-255-298",
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p1", "ogn-271-298");
    game.playerOne.move([first, second], "battlefield:0");
    settle(game);
    expect(strength(game, first)).toBe(3);
    expect(strength(game, second)).toBe(1);
  });
});
