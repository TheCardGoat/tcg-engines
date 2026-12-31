import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Raging Firebrand", () => {
  it("discounts only the next spell played that turn", () => {
    const spell = "ogn-095-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-031-298", spell, spell], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, "ogn-031-298");
    settle(game);
    const first = game.id("p1", spell, "hand");
    game.playerOne.play(first, { targets: [[target]] });
    settle(game);
    const second = game.id("p1", spell, "hand");
    game.playerOne.expectFailure({ type: "play", card: second, targets: [[target]] });
    game.energy("p1", 2);
    game.playerOne.play(second, { targets: [[target]] });
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
});
