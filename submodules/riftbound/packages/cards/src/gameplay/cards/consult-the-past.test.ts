import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Consult the Past", () => {
  it("draws two when revealed from Hidden in response", () => {
    const rune = "ogn-089-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-083-298"],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { hand: ["ogn-058-298"], board: [{ cardId: rune }, { cardId: rune }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = game.id("p1", "ogn-083-298", "hand"),
      target = game.id("p1", unit, "board");
    game.power("p1", rune);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    const top = game.state.players.p1.deck.slice(0, 2);
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(card);
    game.resolveChain();
    expect(game.state.players.p1.hand).toEqual(top);
  });
});
