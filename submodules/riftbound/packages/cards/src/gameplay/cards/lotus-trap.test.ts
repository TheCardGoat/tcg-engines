import { describe, expect, it } from "vitest";

import { lotus, hit, big, setup, cast, damageEvents } from "../testing/smite-lotus.ts";

describe("doubles every damage", () => {
  it("doubles every damage event for the turn, without changing its source", () => {
    const game = setup(
      { hand: [lotus, hit, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    cast(game, hit, target);
    expect(game.state.cards[target].damage).toBe(6);
    cast(game, hit, target);
    expect(damageEvents(game, target).map((e) => e.amount)).toEqual([6, 6]);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.events.find((e) => e.type === "killed" && e.card === target)).toMatchObject({
      actor: "p1",
      spell: true,
    });
  });
});
