import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Teemo, Scout", () => {
  it("can play from Hidden and gains three Might for the turn", () => {
    const card = "ogn-197-298",
      rune = "ogn-166-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const teemo = game.id("p1", card),
      before = might(game.state, game.state.cards[teemo]);
    game.power("p1", rune);
    game.playerOne.hide(teemo, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.play(teemo);
    settle(game);
    expect(game.state.cards[teemo]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(might(game.state, game.state.cards[teemo])).toBe(before + 3);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[teemo])).toBe(before);
  });
});
