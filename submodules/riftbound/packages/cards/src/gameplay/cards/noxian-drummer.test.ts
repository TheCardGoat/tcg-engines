import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields } from "../testing/movement.ts";

describe("Noxian Drummer", () => {
  it("Noxian Drummer's trigger plays its Recruit at its new location", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-222-298" }] } }, fields);
    game.playerOne.move([game.id("p1", "ogn-222-298")], "battlefield:0");
    game.resolveChain();
    const recruit = game.id("p1", "ogn-271-298", "board");
    expect(game.state.cards[recruit]).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.showdown?.location).toBe("battlefield:0");
  });
});
