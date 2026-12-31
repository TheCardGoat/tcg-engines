import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Cleave", () => {
  it("gives a unit Assault for the turn", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-004-298"], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, "ogn-004-298", [[target]]);
    settle(game);
    game.playerOne.move([target], "battlefield:0");
    expect(might(game.state, game.state.cards[target])).toBe(7);
  });
});
