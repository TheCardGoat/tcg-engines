import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle, strength } from "../testing/conditional-units.ts";

describe("En Garde", () => {
  it("En Garde checks the target's companions when it resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-046-298", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const target = game.id("p1", "ogn-219-298", "board"),
      companion = game.id("p1", "ogn-049-298");
    play(game, "ogn-046-298", [[target]]);
    play(game, "ogn-104-298", [[companion]]);
    settle(game);
    expect(strength(game, target)).toBe(6);
  });
  it("En Garde grants just one Might if a companion arrives before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-046-298", "ogs-011-024"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const target = game.id("p1", "ogn-219-298", "board"),
      companion = game.id("p1", "ogn-049-298");
    play(game, "ogn-046-298", [[target]]);
    play(game, "ogs-011-024", [[companion]]);
    settle(game);
    expect(strength(game, target)).toBe(5);
  });
});
