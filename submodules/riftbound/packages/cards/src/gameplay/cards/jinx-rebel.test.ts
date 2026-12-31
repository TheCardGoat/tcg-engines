import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Jinx", () => {
  it("Jinx triggers once for a two-card discard and again for a separate discard", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-030-298", "ogn-003-298", "ogn-219-298", "ogn-049-298", "ogn-052-298"],
          board: [...resources(), { cardId: "ogn-202-298", ready: false }],
        },
      },
      fields,
    );
    const jinx = game.id("p1", "ogn-202-298"),
      initial = might(game.state, game.state.cards[jinx]);
    play(game, "ogn-030-298");
    settle(game);
    game.playerOne.chooseCards([
      game.id("p1", "ogn-219-298", "hand"),
      game.id("p1", "ogn-049-298", "hand"),
    ]);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[jinx].ready).toBe(true);
    expect(might(game.state, game.state.cards[jinx])).toBe(initial + 1);
    play(game, "ogn-003-298");
    settle(game);
    game.playerOne.chooseCards([game.id("p1", "ogn-052-298", "hand")]);
    settle(game);
    expect(might(game.state, game.state.cards[jinx])).toBe(initial + 2);
  });
});
