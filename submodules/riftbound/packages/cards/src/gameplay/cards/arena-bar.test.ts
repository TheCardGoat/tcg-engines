import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Arena Bar", () => {
  it("Arena Bar buffs an exhausted friendly unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298"],
          board: [
            ...resources(),
            { cardId: "ogn-124-298" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      bar = game.id("p1", "ogn-124-298");
    game.playerOne.activate(bar, 0, { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].buff).toBe(1);
    play(game, "ogn-146-298", [[unit]]);
    game.resolveChain();
    expect(game.state.cards[unit].ready).toBe(true);
  });
});
