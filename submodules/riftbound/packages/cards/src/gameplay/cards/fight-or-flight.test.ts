import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Fight or Flight", () => {
  it("plays from Hidden during a showdown and moves an enemy to its base", () => {
    const card = "ogn-168-298",
      rune = "ogn-166-298",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const spell = game.id("p1", card),
      target = game.id("p2", enemy);
    game.power("p1", rune);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([target], "battlefield:0");
    game.pass();
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.cards[target].location).toBe("p2:base");
  });
});
