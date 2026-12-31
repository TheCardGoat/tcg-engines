import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Eclipse Herald", () => {
  it("readies and gains Might when its controller stuns an enemy", () => {
    const card = "ogn-059-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-050-298"],
          board: [...resources(), { cardId: card, ready: false }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    const herald = game.id("p1", card, "board"),
      target = game.id("p2", unit, "board"),
      before = might(game.state, game.state.cards[herald]);
    play(game, "ogn-050-298", [[target]]);
    settle(game);
    expect(game.state.cards[herald].ready).toBe(true);
    expect(might(game.state, game.state.cards[herald])).toBe(before + 1);
    play(game, "ogn-050-298", [[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[herald])).toBe(before + 1);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[herald])).toBe(before);
  });
});
