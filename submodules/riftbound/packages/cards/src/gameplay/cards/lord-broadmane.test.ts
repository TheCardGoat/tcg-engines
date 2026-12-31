import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, fund, settle } from "../testing/triggers.ts";
import { expectAmbush } from "../testing/ambush.ts";
describe("Lord Broadmane", () => {
  it("can Ambush during an opponent's turn", () => expectAmbush("unl-012-219"));
  it("grants Assault to other friendly units here when played", () => {
    const card = "unl-012-219",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
      },
      fields,
    );
    const ally = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[ally]);
    game.playerOne.move([ally], "battlefield:0");
    fund(game, card);
    game.playerOne.play(game.id("p1", card), { location: "battlefield:0" });
    settle(game);
    expect(might(game.state, game.state.cards[ally])).toBe(before + 1);
  });
});
