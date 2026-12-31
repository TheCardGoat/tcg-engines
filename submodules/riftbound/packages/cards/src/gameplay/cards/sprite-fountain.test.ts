import { describe, expect, it } from "vitest";

import { sprite, id, setup, end, play } from "../testing/unleashed-combat-utility.ts";

describe("Sprite Fountain's death", () => {
  it("Sprite Fountain's death creates a fresh Sprite after its previous Sprite expires", () => {
    const game = setup({ hand: [id(78)] });
    play(game, id(78));
    const fountain = game.id("p1", id(78)),
      old = game.id("p1", sprite, "board");
    expect(game.state.cards[old].ready).toBe(true);
    end(game);
    end(game);
    expect(game.state.cards[fountain].zone).toBe("trash");
    expect(game.state.cards[old].zone).toBe("removed");
    const live = game.ids("p1", sprite, "board");
    expect(live).toHaveLength(1);
    expect(live[0]).not.toBe(old);
    expect(game.state.cards[live[0]]).toMatchObject({ ready: true, location: "p1:base" });
  });
});
