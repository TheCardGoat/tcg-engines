import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
describe("Captain Farron", () => {
  it("gives other local friendly units Assault during an attack", () => {
    const card = "ogn-015-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }, { cardId: unit }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const captain = game.id("p1", card, "board"),
      ally = game.id("p1", unit, "board"),
      original = might(game.state, game.state.cards[captain]);
    game.playerOne.move([captain, ally], "battlefield:0");
    expect(might(game.state, game.state.cards[ally])).toBe(5);
    expect(might(game.state, game.state.cards[captain])).toBe(original);
  });
});
