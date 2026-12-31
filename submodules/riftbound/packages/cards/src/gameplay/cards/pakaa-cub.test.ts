import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Pakaa Cub", () => {
  it("can be hidden and played in response on an opponent's turn", () => {
    const rune = "ogn-126-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-135-298"],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { hand: ["ogn-058-298"], board: [{ cardId: rune }, { cardId: rune }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const cub = game.id("p1", "ogn-135-298", "hand"),
      target = game.id("p1", unit, "board");
    game.power("p1", rune);
    game.playerOne.hide(cub, "battlefield:0");
    game.playerOne.endTurn();
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(cub);
    game.resolveChain();
    expect(game.state.cards[cub]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
});
