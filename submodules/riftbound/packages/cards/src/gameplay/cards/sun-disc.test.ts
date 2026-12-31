import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Sun Disc", () => {
  it("Sun Disc requires Legion and readies only the next unit played", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: Array(3).fill("ogn-219-298"),
          board: [...resources(), { cardId: "ogn-021-298" }],
        },
      },
      fields,
    );
    const disc = game.id("p1", "ogn-021-298");
    game.playerOne.expectFailure({ type: "activate", card: disc, ability: 0 });
    play(game, "ogn-219-298");
    game.playerOne.activate(disc, 0);
    game.resolveChain();
    const next = play(game, "ogn-219-298");
    const last = play(game, "ogn-219-298");
    expect(game.state.cards[next].ready).toBe(true);
    expect(game.state.cards[last].ready).toBe(false);
  });
});
