import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

describe("Block", () => {
  it("plays from Hidden during a showdown, granting Shield and Tank", () => {
    const card = "ogn-057-298",
      rune = "ogn-042-298",
      unit = "ogn-219-298",
      other = "ogn-044-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [
            { cardId: rune },
            { cardId: unit, location: "battlefield:0" },
            { cardId: other, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: enemy }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const block = game.id("p1", card, "hand"),
      target = game.id("p1", unit),
      ally = game.id("p1", other),
      before = might(game.state, game.state.cards[target]);
    game.power("p1", rune);
    game.playerOne.hide(block, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([game.id("p2", enemy)], "battlefield:0");
    game.pass();
    game.playerOne.play(block, { targets: [[target]] });
    game.resolveChain();
    expect(game.state.cards[block].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(before + 3);
    for (let i = 0; i < 10 && !game.state.prompt; i++) game.pass();
    game.playerTwo.expectFailure({ type: "assignDamage", order: [ally, target] });
    game.playerTwo.assignDamage([target, ally]);
  });
});
