import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/movement.ts";

describe("Sneaky Deckhand", () => {
  it("Sneaky Deckhand can enter an open battlefield and must finish a showdown to conquer it", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-176-298", "ogn-219-298"], board: resources() } },
      fields,
    );
    fund(game, "ogn-219-298");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-219-298", "hand"),
      location: "battlefield:0",
    });
    fund(game, "ogn-176-298");
    game.playerOne.play(game.id("p1", "ogn-176-298"), { location: "battlefield:0" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.showdown?.combat).toBe(false);
    game.pass();
    game.pass();
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
  });
});
