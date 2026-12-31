import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, fund, settle } from "../testing/triggers.ts";
describe("Showstopper, Sett", () => {
  it("buffs a friendly unit in base and moves it to a chosen battlefield", () => {
    const spell = "ogn-270-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [spell], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board");
    fund(game, spell);
    game.playerOne.play(game.id("p1", spell), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ buff: 1, location: "battlefield:0" });
  });
});
