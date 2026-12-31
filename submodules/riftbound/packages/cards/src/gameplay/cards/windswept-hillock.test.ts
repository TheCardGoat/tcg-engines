import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Windswept Hillock", () => {
  it("lets a unit here move to another battlefield", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-297-298", "ogn-278-298"],
    );
    const units = game.ids("p1", unit, "board"),
      onHill = units.find((id) => game.state.cards[id].location === "battlefield:0")!,
      elsewhere = units.find((id) => game.state.cards[id].location === "battlefield:1")!;
    game.playerOne.expectFailure({
      type: "move",
      cards: [elsewhere],
      destination: "battlefield:0",
    });
    game.playerOne.move([onHill], "battlefield:1");
    expect(game.state.cards[onHill].location).toBe("battlefield:1");
  });
});
