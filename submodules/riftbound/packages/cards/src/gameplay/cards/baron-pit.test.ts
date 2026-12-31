import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Baron Pit", () => {
  it("allows a unit without Ganking to move here from another battlefield", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
      ["ogn-278-298", "unl-t01"],
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([unit], "battlefield:1");
    expect(game.state.cards[unit].location).toBe("battlefield:1");
  });
});
