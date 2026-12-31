import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Warwick", () => {
  it("enters ready when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-159-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-159-298");
    expect(game.state.cards[game.id("p1", "ogn-159-298")].ready).toBe(true);
  });
  it("Warwick kills only damaged enemies at the battlefield he attacks", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-159-298" }] },
        p2: {
          board: [
            { cardId: "ogn-219-298", damage: 1, location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", damage: 1, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const damaged = game.id("p2", "ogn-219-298", "board"),
      fresh = game.id("p2", "ogn-049-298"),
      elsewhere = game.id("p2", "ogn-088-298");
    game.playerOne.move([game.id("p1", "ogn-159-298")], "battlefield:0");
    game.resolveChain();
    expect(game.state.cards[damaged].zone).toBe("trash");
    expect(game.state.cards[fresh].zone).toBe("board");
    expect(game.state.cards[elsewhere].zone).toBe("board");
  });
});
