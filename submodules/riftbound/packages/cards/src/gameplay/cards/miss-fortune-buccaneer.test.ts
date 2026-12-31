import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/movement.ts";

describe("Miss Fortune", () => {
  it("may be played directly to an open battlefield", () => {
    const card = "ogn-193-298";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    fund(game, card);
    const id = game.id("p1", card);
    game.playerOne.play(id, { location: "battlefield:0" });
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:0");
  });
  it("Miss Fortune extends open-battlefield play permission to friendly units", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-219-298"], board: [...resources(), { cardId: "ogn-193-298" }] } },
      fields,
    );
    fund(game, "ogn-219-298");
    game.playerOne.play(game.id("p1", "ogn-219-298", "hand"), { location: "battlefield:0" });
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: false });
  });
});
