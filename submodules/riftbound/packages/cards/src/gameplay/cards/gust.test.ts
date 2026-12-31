import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Gust", () => {
  it("returns an eligible battlefield unit to its owner's hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-169-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-052-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-052-298", "board");
    play(game, "ogn-169-298", [[target]]);
    game.resolveChain();
    expect(game.state.players.p2.hand).toContain(target);
  });
  it("Gust rechecks Might after an opponent increases its target's Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-169-298"], board: resources() },
        p2: {
          hand: ["ogn-058-298"],
          board: [
            { cardId: "ogn-052-298", location: "battlefield:0" },
            { cardId: "ogn-042-298" },
            { cardId: "ogn-042-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    play(game, "ogn-169-298", [[unit]]);
    game.pass();
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("board");
    expect(might(game.state, game.state.cards[unit])).toBe(4);
  });
});
