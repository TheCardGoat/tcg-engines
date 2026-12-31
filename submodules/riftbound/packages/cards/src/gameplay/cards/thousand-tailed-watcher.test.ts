import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { expectAccelerate } from "../testing/keywords.ts";
import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Thousand-Tailed Watcher", () => {
  it("can pay Accelerate to enter ready", () => {
    expectAccelerate("ogn-116-298", 7, "ogn-089-298", 1);
  });
  it("Thousand-Tailed Watcher reduces every enemy unit, including units in base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-116-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const friendly = game.id("p1", "ogn-219-298", "board");
    const before = might(game.state, game.state.cards[friendly]);
    play(game, "ogn-116-298");
    game.resolveChain();
    expect(might(game.state, game.state.cards[friendly])).toBe(before);
    for (const id of game.ids("p2", "ogn-219-298", "board"))
      expect(might(game.state, game.state.cards[id])).toBe(1);
    const big = game.id("p2", "ogn-049-298", "board");
    expect(might(game.state, game.state.cards[big])).toBe(
      Math.max(1, getGameplayCard("ogn-049-298").might! - 3),
    );
  });
});
