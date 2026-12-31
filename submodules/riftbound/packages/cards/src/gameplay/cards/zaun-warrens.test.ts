import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Zaun Warrens", () => {
  it("discards a card then draws on conquest", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-049-298"], board: [{ cardId: unit }] } },
      ["ogn-298-298", "ogn-278-298"],
    );
    const discarded = game.id("p1", "ogn-049-298", "hand"),
      top = game.state.players.p1.deck[0];
    conquer(game, game.id("p1", unit, "board"));
    game.playerOne.chooseCards([discarded]);
    game.resolveChain();
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
});
