import { describe, expect, it } from "vitest";

import { unit, kill, id, setup, cast, play } from "../testing/unleashed-combat-utility.ts";

describe("Tactical Retreat", () => {
  it("Tactical Retreat saves once, heals and recalls despite Vilemaw's Lair", () => {
    const game = setup(
      {
        hand: [id(175), kill, kill],
        board: [{ cardId: unit, location: "battlefield:0", damage: 2 }],
      },
      {},
      "ogn-295-298",
    );
    const target = game.id("p1", unit, "board");
    play(game, id(175), { targets: [[target]] });
    cast(game, kill, [[target]]);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      location: "p1:base",
      damage: 0,
      ready: false,
    });
    expect(game.state.events.some((e) => e.type === "moved" && e.card === target)).toBe(false);
    cast(game, kill, [[target]]);
    expect(game.state.cards[target].zone).toBe("trash");
  });
});
