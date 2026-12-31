import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Darius, Trifarian", () => {
  it("Darius can be the second card himself and does not trigger for later cards", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-040-298", "ogn-027-298", "ogn-219-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-040-298");
    play(game, "ogn-027-298");
    settle(game);
    const darius = game.id("p1", "ogn-027-298");
    expect(game.state.cards[darius].ready).toBe(true);
    expect(might(game.state, game.state.cards[darius])).toBe(7);
    play(game, "ogn-219-298");
    settle(game);
    expect(might(game.state, game.state.cards[darius])).toBe(7);
  });
});
