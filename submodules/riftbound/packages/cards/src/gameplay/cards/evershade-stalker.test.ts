import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Evershade Stalker", () => {
  it("discards a card and then draws when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["unl-123-219", "ogn-219-298"], board: resources() } },
      fields,
    );
    const discarded = game.id("p1", "ogn-219-298", "hand"),
      top = game.state.players.p1.deck[0];
    play(game, "unl-123-219");
    settle(game);
    game.playerOne.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
});
