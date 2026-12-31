import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Minefield", () => {
  it("puts the top two cards of its controller's deck into the trash on conquest", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }] } }, [
      "sfd-212-221",
      "ogn-278-298",
    ]);
    const top = game.state.players.p1.deck.slice(0, 2);
    conquer(game, game.id("p1", unit, "board"));
    expect(game.state.players.p1.trash).toEqual(top);
  });
});
